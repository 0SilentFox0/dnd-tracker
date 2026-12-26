// Plays one battle twice, with the morale module and with the `courage` scale, and collects every difference.
// The importing test must mock `@/lib/utils/rules/scales/ready/switch` with `{ TAKEN_OVER: [] }`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';

import {
    compare,
    type Diff,
    type LateCheck,
    type RollEvent,
    type Trace,
} from './compare';
import { type Recording, RECORDING } from './recording';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import {
    AttackType,
    BattleStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import {
    attackBodySchema,
    checkRollSchema,
} from '@/lib/schemas/battle/battles';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAbilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { createBonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { checkRollMutation } from '@/lib/server/battles/mutations/check-roll/check-roll-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { createStartMutation } from '@/lib/server/battles/mutations/start/start-mutation';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    applyBakedAuras,
    bakePassives,
} from '@/lib/utils/abilities/build/bake';
import { resolveLimitFormulas } from '@/lib/utils/abilities/build/limit-formulas';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { scaleAbilities, withScales } from '@/lib/utils/abilities/build/scales';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/value';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { modeEnter } from '@/lib/utils/battle/modes/server';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { settlePhase } from '@/lib/utils/battle/pipeline/run-battle-mutation/settle';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import {
    calculateInitiative,
    sortByInitiative,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import type { ReadyScaleId } from '@/lib/utils/rules/scales/ready/ids';
import { TAKEN_OVER } from '@/lib/utils/rules/scales/ready/switch';
import {
    type Takeover,
    takeoverOf,
} from '@/lib/utils/rules/scales/ready/takeover';
import { upgradeScaleNames } from '@/lib/utils/rules/scales/ready/upgrade-names';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { composition, storedModules } from '@/lib/utils/rules/systems/catalog';
import { moralePart } from '@/systems/morale/rules/cap';
import { awaitsMoraleCheck } from '@/systems/morale/rules/check/awaits-check';
import { effectiveMorale } from '@/systems/morale/rules/effective-morale';
import { pendingMoraleOf } from '@/systems/morale/rules/state';
import { moraleCheckMutation } from '@/systems/morale/server/battle/morale-check-mutation';
import type { AbilityEvent } from '@/types/abilities';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export type Side = 'module' | 'scale';

export const NAMES = (takeoverOf('courage') as Takeover).names;

export const packFile = <T>(name: string): T =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), 'data/templates/heroes-homm', `${name}.json`),
            'utf8'
        )
    ) as T;

export function setSide(side: Side): void {
    (TAKEN_OVER as ReadyScaleId[]).splice(
        0,
        Number.MAX_SAFE_INTEGER,
        ...(side === 'scale' ? (['courage'] as const) : [])
    );
}

/** `heroes-homm` as a campaign stores it, with `patch` over the sections */
function rulesOf(side: Side, patch: Record<string, unknown>): Ruleset {
    const rules = parseRules({
        ...packFile<Record<string, unknown>>('rules'),
        ...patch,
    });

    if (side === 'module') return rules;

    // the seeding leaves the module in the composition until the step that removes it
    const kept = storedModules(rules.system).filter((id) => id !== 'morale');

    const stillOn = composition({
        ...rules.system,
        modules: kept,
    }).modules.includes('morale');

    return {
        ...rules,
        system: {
            ...rules.system,
            modules: stillOn ? [...kept, '-morale'] : kept,
        },
    };
}

export const SWORD: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

export interface HeroSpec {
    id: string;
    side?: ParticipantSide;
    morale?: number;
    /** Written with the module's names; the scale side gets them translated */
    abilities?: ResolvedAbility[];
    hp?: number;
    initiative?: number;
    at?: GridPoint;
}

const MAX_STEPS = 200;

export class Battle {
    readonly rules: Ruleset;

    ctx!: BattleMutationContext;

    readonly trace: Trace = { events: [], late: [] };

    /** Every morale die shows this face instead of the next draw */
    forcedDie?: number;

    draws = 0;

    private readonly base: Rng;

    private forced: number[] = [];

    private drawn: number[] = [];

    private turnStart = new Map<string, number>();

    private readonly attack = createAttackMutation(
        {
            loadPool: async () => ({ units: [], races: [] }),
            loadSpells: async () => [],
        } as never,
        { serverRolls: true }
    );

    private readonly pool = {
        loadPool: async () => ({ units: [], races: [] }),
    };

    constructor(
        readonly side: Side,
        readonly seed: number,
        patch: Record<string, unknown> = {}
    ) {
        this.rules = rulesOf(side, patch);
        this.base = mulberry32(seed);
    }

    readonly rng: Rng = () => {
        const value = this.forced.shift() ?? this.base();

        this.draws++;
        this.drawn.push(value);

        return value;
    };

    translate(abilities: ResolvedAbility[]): ResolvedAbility[] {
        return this.side === 'scale'
            ? upgradeScaleNames(abilities, NAMES, 'courage')
            : abilities;
    }

    /** Puts the own morale of a row on the participant the way its side does */
    withOwn(
        p: BattleParticipant,
        morale: number,
        who: 'heroes' | 'units'
    ): BattleParticipant {
        const row = { characteristics: { ext: { morale: { value: morale } } } };

        return this.side === 'module'
            ? moralePart(p, { row, rules: this.rules, refs: {} })
            : withScales(p, row, this.rules, who);
    }

    hero(spec: HeroSpec): BattleParticipant {
        const base = makeParticipant({
            id: spec.id,
            side: spec.side ?? ParticipantSide.ALLY,
            hp: spec.hp ?? 200,
            maxHp: spec.hp ?? 200,
            abilities: [
                ...this.translate(spec.abilities ?? []),
                ...mechanicAbilities(this.rules, 'heroes'),
                ...scaleAbilities(this.rules, 'heroes'),
            ],
        });

        const initiative = spec.initiative ?? 10;

        const p: BattleParticipant = {
            ...base,
            basicInfo: {
                ...base.basicInfo,
                battleId: 'b1',
                sourceId: spec.id,
                controlledBy: 'dm',
            },
            abilities: {
                ...base.abilities,
                initiative,
                baseInitiative: initiative,
            },
            battleData: {
                ...base.battleData,
                attacks: [SWORD],
                ...(spec.at && { position: spec.at }),
            },
        };

        return resolveLimitFormulas(
            bakePassives(this.withOwn(p, spec.morale ?? 0, 'heroes'))
        );
    }

    async start(
        field: BattleParticipant[],
        map: BattleMapConfig | null = null
    ): Promise<void> {
        const run = { round: 1, rng: this.rng, rules: this.rules, map };

        const base = context({
            participants: field,
            rng: this.rng,
            isDM: true,
        });

        this.ctx = {
            ...base,
            scene: { ...base.scene, status: BattleStatus.PREPARED },
            meta: {
                ...base.meta,
                rules: this.rules,
                map,
                setup: [{ id: 'x', type: 'unit', side: 'ally' }] as never,
            },
        };

        // what `buildStartOrder` does after it has read the rows
        const mutation = createStartMutation(async () => {
            const aured = applyBakedAuras(
                field,
                new Set(field.map((p) => p.basicInfo.id))
            );

            const joined = runJoinTriggers(
                aured.map((p) => modeEnter(map, p)),
                run
            ).participants;

            const begun = runAbilities(
                joined,
                { type: 'roundStart' },
                run
            ).participants;

            const rolled = begun.map((p) => ({
                ...p,
                abilities: {
                    ...p.abilities,
                    initiative: calculateInitiative(p, begun, {
                        rules: this.rules,
                    }),
                },
            }));

            return {
                order: fireFirstTurnMechanics(
                    sortByInitiative(rolled, this.rules),
                    run
                ).participants,
                reserve: [],
                triggerLogEntries: [],
                heroesRead: [],
            };
        });

        await this.apply(mutation);
    }

    /** What the pipeline does around a mutation, without the database and the battle plan */
    async apply(
        mutate: (
            ctx: BattleMutationContext
        ) => MutationResult | Promise<MutationResult>
    ): Promise<void> {
        const ctx = this.ctx;

        const settled = settleCheckPause(ctx, await mutate(ctx), this.rng);

        const out = settlePhase({
            loaded: ctx,
            withPlan: settled,
            isDryRun: false,
            rng: this.rng,
            skipGrantExpiry: !!settled.history,
        });

        const map = out.scene?.map;

        this.ctx = {
            ...ctx,
            participants: out.participants,
            pending: out.pending,
            // nobody picks a crit effect here, and an open choice holds a lost turn
            scene: {
                ...applyScenePatch(ctx.scene, out.scene ?? {}),
                pendingChoice: null,
            },
            meta: map === undefined ? ctx.meta : { ...ctx.meta, map },
        };
    }

    private async attempt(
        mutate: Parameters<Battle['apply']>[0]
    ): Promise<void> {
        try {
            await this.apply(mutate);
        } catch (error) {
            if (!(error instanceof BattleRuleError)) throw error;
        }
    }

    get active(): boolean {
        return this.ctx.scene.status === BattleStatus.ACTIVE;
    }

    get actor(): BattleParticipant {
        return this.ctx.participants[this.ctx.scene.turnIndex];
    }

    find(id: string): BattleParticipant {
        const found = this.ctx.participants.find((p) => p.basicInfo.id === id);

        if (!found) throw new Error(`no participant ${id}`);

        return found;
    }

    /** A change from outside the turn flow: the DM's hand, a newcomer */
    patch(change: (ps: BattleParticipant[]) => BattleParticipant[]): void {
        this.ctx = {
            ...this.ctx,
            participants: change(this.ctx.participants),
        };
    }

    settle(): Promise<void> {
        return this.apply((ctx) => ({
            participants: ctx.participants,
            pending: ctx.pending,
            events: [],
        }));
    }

    emit(event: AbilityEvent): Promise<void> {
        return this.apply((ctx) => ({
            participants: runAbilities(ctx.participants, event, {
                round: ctx.scene.round,
                rng: this.rng,
                rules: this.rules,
                map: ctx.meta.map,
            }).participants,
            pending: ctx.pending,
            events: [],
        }));
    }

    value(p: BattleParticipant): number {
        return this.side === 'module'
            ? effectiveMorale(p, this.ctx.participants).value
            : scaleValue(p, 'courage', this.ctx.participants).value;
    }

    private die(face: number | undefined, sides: number): void {
        if (face !== undefined) this.forced = [(face - 0.5) / sides];
    }

    private record(
        actor: string,
        round: number,
        die: number,
        outcome: RollEvent['outcome'],
        value: number
    ): void {
        this.trace.events.push({
            type: 'roll',
            round,
            actor,
            die,
            outcome,
            value,
            draws: this.draws,
        });
    }

    /** The scale side: answers the first open check, false when there is none */
    private async answerCheck(): Promise<boolean> {
        const holder = this.ctx.participants.find(
            (p) => openChecksOf(p).length > 0
        );

        if (!holder) return false;

        const check = openChecksOf(holder)[0];

        if (check.kind === 'strike') throw new Error('unexpected strike');

        const id = holder.basicInfo.id;

        const { round } = this.ctx.scene;

        const value = this.value(holder);

        this.turnStart.set(`${round}:${id}`, value);
        this.die(this.forcedDie, 10);

        const from = this.drawn.length;

        await this.apply((ctx) =>
            checkRollMutation(
                ctx,
                checkRollSchema.parse({
                    rolls: [
                        {
                            participantId: id,
                            checkId: check.id,
                            dice: 'auto',
                        },
                    ],
                }),
                this.pool
            )
        );

        const die = Math.floor(this.drawn[from] * 10) + 1;

        const passed = die + check.bonus >= check.atLeast;

        // courage asks for 11, panic for 1
        const outcome =
            check.atLeast === 11
                ? passed
                    ? 'extra'
                    : 'none'
                : passed
                  ? 'none'
                  : 'skip';

        this.record(id, round, die, outcome, value);

        return true;
    }

    /** The module side: what a player does when the morale window opens; true when it asked for one */
    private async rollMorale(): Promise<boolean> {
        const actor = this.actor;

        const id = actor.basicInfo.id;

        const { participants, scene } = this.ctx;

        if (!awaitsMoraleCheck({ participants, scene }, id)) return false;

        const { round } = scene;

        const value = this.value(actor);

        this.turnStart.set(`${round}:${id}`, value);
        this.die(this.forcedDie, 10);

        const die = Math.floor(this.rng() * 10) + 1;

        await this.apply((ctx) =>
            moraleCheckMutation(ctx, { participantId: id, d10Roll: die })
        );

        const result = pendingMoraleOf(this.ctx.scene.sceneState)?.moraleResult;

        const outcome = result?.hasExtraTurn
            ? 'extra'
            : result?.shouldSkipTurn
              ? 'skip'
              : 'none';

        // the scale passes a lost turn on by itself, inside the same call
        if (outcome === 'skip')
            await this.apply((ctx) => nextTurnMutation(ctx));

        this.record(id, round, die, outcome, value);

        return true;
    }

    /** Plays up to the next turn somebody acts in; null when the battle is over */
    async turn(): Promise<BattleParticipant | null> {
        for (let i = 0; i < MAX_STEPS && this.active; i++) {
            const answered =
                this.side === 'scale'
                    ? await this.answerCheck()
                    : await this.rollMorale();

            if (answered) continue;

            this.observe();

            return this.actor;
        }

        if (this.active) throw new Error('stuck');

        return null;
    }

    private observe(): void {
        const actor = this.actor;

        const { round } = this.ctx.scene;

        const key = `${round}:${actor.basicInfo.id}`;

        if (!this.turnStart.has(key))
            this.turnStart.set(key, this.value(actor));

        this.trace.events.push({
            type: 'step',
            round,
            actor: actor.basicInfo.id,
            extra: !!actor.battleData.extraTurnActive,
            draws: this.draws,
            order: this.ctx.participants.map((p) => p.basicInfo.id).join(','),
            units: Object.fromEntries(
                this.ctx.participants.map((p) => [
                    p.basicInfo.id,
                    {
                        hp: p.combatStats.currentHp,
                        temp: p.combatStats.tempHp,
                        status: p.combatStats.status,
                        reaction: p.actionFlags.hasUsedReaction,
                        value: this.value(p),
                    },
                ])
            ),
        });
    }

    /** The module can ask for a check after the turn has begun; the scale asks only at its start */
    recordLate(): void {
        if (this.side !== 'module') return;

        const actor = this.actor;

        const { participants, scene } = this.ctx;

        if (!awaitsMoraleCheck({ participants, scene }, actor.basicInfo.id))
            return;

        const late: LateCheck = {
            type: 'late',
            round: scene.round,
            actor: actor.basicInfo.id,
            startValue:
                this.turnStart.get(`${scene.round}:${actor.basicInfo.id}`) ?? 0,
            value: this.value(actor),
        };

        this.trace.late.push(late);
    }

    /** Ends the turn of `actor` unless something has already passed it on */
    async end(actor: BattleParticipant, round: number): Promise<void> {
        if (
            this.active &&
            this.ctx.scene.round === round &&
            this.actor.basicInfo.id === actor.basicInfo.id &&
            !this.ctx.participants.some((p) => openChecksOf(p).length > 0)
        )
            await this.apply((ctx) => nextTurnMutation(ctx));
    }

    /** `count` acting turns, `policy` playing each */
    async play(
        count: number,
        policy: (actor: BattleParticipant) => Promise<void> = async () => {}
    ): Promise<void> {
        for (let i = 0; i < count; i++) {
            const actor = await this.turn();

            if (!actor) return;

            const { round } = this.ctx.scene;

            await policy(actor);
            await this.end(actor, round);
        }
    }

    strike(
        attackerId: string,
        targetId: string,
        attack: BattleAttack,
        d20Roll: number,
        damageRoll: (sides: number) => number
    ): Promise<void> {
        return this.attempt((ctx) => {
            const attacker = this.find(attackerId);

            return this.attack(
                ctx,
                attackBodySchema.parse({
                    attackerId,
                    targetId,
                    attackId: attack.id,
                    d20Roll,
                    damageRolls: damageDiceSlots(
                        attacker,
                        attack,
                        this.rules
                    ).map(damageRoll),
                })
            );
        });
    }

    use(
        slot: 'action' | 'bonusAction',
        participantId: string,
        abilityKey: string,
        targetIds: string[]
    ): Promise<void> {
        const mutation =
            slot === 'action'
                ? createAbilityActionMutation(this.pool)
                : createBonusActionMutation(this.pool);

        return this.attempt((ctx) =>
            mutation(ctx, {
                participantId,
                abilityKey,
                targetParticipantIds: targetIds,
            })
        );
    }
}

let abilityCount = 0;

/** A hero ability in the module's names; `id` must be the same on both sides */
export function ability(
    effects: object[],
    over: {
        id?: string;
        trigger?: object;
        limits?: object;
    } = {}
): ResolvedAbility {
    const id = over.id ?? `t${abilityCount++}`;

    return resolved(
        {
            id,
            name: id,
            trigger: over.trigger ?? { event: 'passive' },
            ...(over.limits && { limits: over.limits }),
            effects,
        } as never,
        { type: 'skill', id, name: id }
    );
}

export type Scenario = (battle: Battle) => Promise<void>;

async function traceOf(
    side: Side,
    seed: number,
    scenario: Scenario,
    patch: Record<string, unknown>
): Promise<Trace> {
    setSide(side);

    let battle: Battle | undefined;

    const random = vi.spyOn(Math, 'random');

    try {
        battle = new Battle(side, seed, patch);
        random.mockImplementation(battle.rng);

        await scenario(battle);

        return battle.trace;
    } catch (error) {
        return {
            ...(battle?.trace ?? { events: [], late: [] }),
            error: (error as Error).stack?.split('\n').slice(0, 4).join(' '),
        };
    } finally {
        random.mockRestore();
        setSide('module');
    }
}

export async function parity(
    record: Recording,
    seed: number | string,
    scenario: Scenario,
    patch: Record<string, unknown> = {}
): Promise<{ diffs: Diff[]; module: Trace; scale: Trace }> {
    const n = typeof seed === 'number' ? seed : 1;

    if (RECORDING)
        record.take(String(seed), await traceOf('module', n, scenario, patch));

    const byModule = record.get(String(seed));

    const byScale = await traceOf('scale', n, scenario, patch);

    return {
        diffs: compare(seed, byModule, byScale),
        module: byModule,
        scale: byScale,
    };
}

export { ALLOWED, type Diff, unexpected, writeReport } from './compare';
