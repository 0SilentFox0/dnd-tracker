/** One fight driven through the real entry points, either with the module or with the ready mechanic */
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { buildInlineSummon } from '@/lib/utils/battle/summon/inline-summon';
import { SECTION_DEFAULTS } from '@/lib/utils/rules/defaults';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import { DND5E_META } from '@/systems/dnd5e/meta';
import { HOMM_META } from '@/systems/homm/meta';
import { RETALIATION } from '@/systems/retaliation/rules/state';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export type Mode = 'module' | 'mechanic';
export type Base = 'homm' | 'dnd5e';

export const MODES: readonly Mode[] = ['module', 'mechanic'];

const PRESET_MODULES: Record<Base, readonly string[]> = {
    homm: HOMM_META.preset.modules,
    dnd5e: DND5E_META.preset.modules,
};

export function rulesFor(base: Base, mode: Mode): Ruleset {
    const own = PRESET_MODULES[base].filter((m) => m !== 'retaliation');

    const modules = mode === 'module' ? [...own, 'retaliation'] : own;

    const system = { key: base, modules };

    const sections: Record<string, unknown> = { ...defaultRulesFor(system) };

    const rules = {
        ...SECTION_DEFAULTS,
        ...sections,
        actions: {
            ...(sections.actions as object),
            enabled: true,
            retaliation: true,
            opportunityAttacks: true,
        },
        tables: {},
        system,
        customMechanics: { list: [] },
    } as unknown as Ruleset;

    return mode === 'module'
        ? rules
        : {
              ...rules,
              customMechanics: {
                  list: [READY_MECHANICS.counterBlow.build(rules)],
              },
          };
}

export const SWORD: BattleAttack = {
    id: 'sword',
    name: 'Меч',
    type: 'melee',
    attackBonus: 6,
    damageDice: '1d8',
    damageType: 'slashing',
};

/** Off the map a melee attack with several targets is a series of strikes */
export const FLAIL: BattleAttack = {
    ...SWORD,
    id: 'flail',
    name: 'Ціп',
    damageDice: '1d4',
    maxTargets: 3,
};

export const BOW: BattleAttack = {
    id: 'bow',
    name: 'Лук',
    type: 'ranged',
    attackBonus: 6,
    damageDice: '1d6',
    damageType: 'piercing',
    maxTargets: 3,
};

export const passiveFlag = (name: string, extra: object = {}): ResolvedAbility =>
    resolved(
        {
            id: name,
            trigger: { event: 'passive' },
            effects: [{ kind: 'flag', flag: name, ...extra } as AnyEffect],
        },
        { id: name }
    );

/** An ally's turn start gives spent reactions back outside their owners' turns */
export const rally = resolved(
    {
        id: 'rally',
        trigger: { event: 'turnStart' },
        effects: [
            {
                kind: 'grantAction',
                refreshReaction: true,
                target: 'allAllies',
            } as AnyEffect,
        ],
    },
    { id: 'rally' }
);

export interface UnitSpec {
    id: string;
    enemy?: boolean;
    hero?: boolean;
    hp?: number;
    abilities?: ResolvedAbility[];
    reactionSpent?: boolean;
    attacks?: BattleAttack[];
}

export function unit(rules: Ruleset, spec: UnitSpec): BattleParticipant {
    const hp = spec.hp ?? 60;

    const p = makeParticipant({
        id: spec.id,
        side: spec.enemy ? ParticipantSide.ENEMY : ParticipantSide.ALLY,
        hp,
        maxHp: hp,
    });

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            battleId: 'b1',
            controlledBy: 'dm',
            sourceType: spec.hero
                ? ParticipantSourceType.CHARACTER
                : ParticipantSourceType.UNIT,
        },
        battleData: {
            ...p.battleData,
            attacks: spec.attacks ?? [SWORD, FLAIL, BOW],
            resolvedAbilities: [
                ...(spec.abilities ?? []),
                ...mechanicAbilities(rules, spec.hero ? 'heroes' : 'units'),
            ],
        },
        actionFlags: {
            ...p.actionFlags,
            hasUsedReaction: !!spec.reactionSpent,
        },
    };
}

/** Storage that differs by design, and nothing else */
function normalise(p: BattleParticipant, mode: Mode) {
    const {
        resolvedAbilities,
        abilityUsage,
        strikeBacks,
        system,
        ...battleData
    } = p.battleData;

    const moduleCount = RETALIATION.of(p)?.used;

    if (mode === 'module' ? strikeBacks : moduleCount)
        throw new Error(`${mode} fight wrote the other side's counter`);

    const stripped = RETALIATION.patch(p, undefined).system ?? system;

    const uses = Object.entries(abilityUsage ?? {}).filter(
        ([key]) => !key.startsWith('mechanic:')
    );

    return {
        ...p,
        answers: (mode === 'module' ? moduleCount : strikeBacks) ?? 0,
        battleData: {
            ...battleData,
            resolvedAbilities: resolvedAbilities?.filter(
                (a) => a.source.type !== 'mechanic'
            ),
            abilityUsage: uses.length ? Object.fromEntries(uses) : undefined,
            system:
                stripped && Object.keys(stripped.data as object).length
                    ? stripped
                    : undefined,
        },
    };
}

export interface Step {
    rngCalls: number;
    participants: ReturnType<typeof normalise>[];
    events: MutationResult['events'];
    texts: string[];
    scene: BattleMutationContext['scene'];
}

export interface AttackOp {
    attackerId: string;
    targetIds: string[];
    attackId?: string;
    d20Roll?: number;
    damageRolls?: number[];
}

export function mulberry32(seed: number): () => number {
    let a = seed >>> 0;

    return () => {
        a = (a + 0x6d2b79f5) >>> 0;

        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const WOLF_ID = 'inline:s:1';

/** A creature summoned during the fight, built the way a spell builds it */
export async function withWolf(
    rules: Ruleset,
    order: BattleParticipant[],
    ownerId: string
): Promise<BattleParticipant> {
    const owner = order.find((p) => p.basicInfo.id === ownerId);

    if (!owner) throw new Error(`no participant ${ownerId}`);

    return buildInlineSummon({
        req: {
            ownerId,
            count: 1,
            spellId: 's',
            inline: {
                name: 'Wolf',
                size: 'medium',
                ac: 12,
                hp: 40,
                attacks: [
                    {
                        name: 'Bite',
                        attackBonus: 6,
                        damageDice: '1d6',
                        damageType: 'piercing',
                    },
                ],
            },
        },
        owner,
        order,
        number: 1,
        opts: { campaignId: 'c1', battleId: 'b1', rules },
    });
}

const manual = createAttackMutation();

const automatic = createAttackMutation(undefined, { serverRolls: true });

export class Fight {
    readonly steps: Step[] = [];

    ctx: BattleMutationContext;

    private calls = 0;

    private readonly rng: () => number;

    constructor(
        readonly mode: Mode,
        rules: Ruleset,
        participants: BattleParticipant[],
        seed = 7,
        /** Rendered text is a pure function of the event, and rendering 40k of them is slow */
        private readonly rendered = true
    ) {
        const next = mulberry32(seed);

        this.rng = () => {
            this.calls++;

            return next();
        };

        const base = context();

        this.ctx = {
            ...base,
            meta: { ...base.meta, rules },
            participants,
            userId: 'dm',
            isDM: true,
            rng: this.rng,
        };
    }

    get(id: string): BattleParticipant {
        const found = this.ctx.participants.find((p) => p.basicInfo.id === id);

        if (!found) throw new Error(`no participant ${id}`);

        return found;
    }

    get current(): BattleParticipant {
        return this.ctx.participants[this.ctx.scene.turnIndex];
    }

    /** Lets a random fight attack again within one turn */
    refreshAction(id: string) {
        this.ctx = {
            ...this.ctx,
            participants: this.ctx.participants.map((p) =>
                p.basicInfo.id === id
                    ? {
                          ...p,
                          actionFlags: {
                              ...p.actionFlags,
                              hasUsedAction: false,
                          },
                      }
                    : p
            ),
        };
    }

    /** Applies one mutation and records everything the players could tell apart */
    async run(
        mutate: (ctx: BattleMutationContext) => MutationResult | Promise<MutationResult>
    ): Promise<Step> {
        const before = this.calls;

        const out = await mutate(this.ctx);

        const scene = { ...this.ctx.scene, ...out.scene };

        this.ctx = {
            ...this.ctx,
            participants: out.participants,
            pending: out.pending,
            scene: { ...scene, sceneState: scene.sceneState ?? undefined },
        };

        const events = out.events;

        const step: Step = {
            rngCalls: this.calls - before,
            participants: this.ctx.participants.map((p) =>
                normalise(p, this.mode)
            ),
            events,
            texts: this.rendered
                ? events.flatMap((e) => [
                      eventTextOf(e, 'uk'),
                      eventTextOf(e, 'en'),
                  ])
                : [],
            scene: this.ctx.scene,
        };

        this.steps.push(step);

        return step;
    }

    attack({ d20Roll, damageRolls = [4], attackId = 'sword', ...op }: AttackOp) {
        return this.run((ctx) =>
            manual(ctx, {
                ...op,
                attackId,
                damageRolls,
                endTurn: false,
                ...(d20Roll === undefined ? { serverRoll: true } : { d20Roll }),
            })
        );
    }

    serverAttack(op: Omit<AttackOp, 'd20Roll' | 'damageRolls'>) {
        return this.run((ctx) =>
            automatic(ctx, {
                ...op,
                serverRoll: true,
                damageRolls: [],
                endTurn: false,
            })
        );
    }

    endTurn() {
        return this.run((ctx) => nextTurnMutation(ctx));
    }

    /** Strikes answered so far, by the participant who answered */
    answeredBy(id: string): number {
        return this.steps
            .flatMap((s) => s.events)
            .filter((e) => e.type === 'retaliation' && e.actorId === id).length;
    }
}
