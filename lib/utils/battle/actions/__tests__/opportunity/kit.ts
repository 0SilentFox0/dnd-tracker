/** Fights on a map through the real move and attack mutations; `Way` says what produces the free strikes */
import {
    type Base,
    digestOf,
    Fight,
    rulesFor as counterBlowRules,
    unit,
    type UnitSpec,
} from '../../../attack/__tests__/counter-blow/kit';

import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { edgeKeyBetween } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { applyCondition5e } from '@/systems/d20/rules/public';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export interface RulesSetup {
    /** The attacks of opportunity switched off by the DM */
    off?: boolean;
    /** The campaign does not have them at all */
    removed?: boolean;
    counterBlow?: boolean;
    actionsOff?: boolean;
}

/** How a campaign gets its free strikes: the module or the ready mechanic */
export interface Way {
    name: string;
    /** Table cases this way answers otherwise than the record, on purpose */
    differs?: Record<
        string,
        { strikes: Record<string, number>; reason: string }
    >;
    rules: (base: Base, setup?: RulesSetup) => Ruleset;
}

/** The preset of the base; the counter blow is its own, and can be added to dnd5e */
export function presetRules(base: Base, setup: RulesSetup = {}): Ruleset {
    const rules = counterBlowRules(base);

    const counterBlow = setup.counterBlow ?? base === 'homm';

    return {
        ...rules,
        actions: { ...rules.actions, enabled: !setup.actionsOff },
        customMechanics: {
            list: counterBlow ? [READY_MECHANICS.counterBlow.build(rules)] : [],
        },
    };
}

export const MODULE_WAY: Way = {
    name: 'module',
    rules: (base, setup = {}) => {
        const rules = presetRules(base, setup);

        const modules = (rules.system.modules ?? []).filter(
            (m) => !setup.removed || m !== 'opportunity'
        );

        return {
            ...rules,
            system: { ...rules.system, modules },
            actions: { ...rules.actions, opportunityAttacks: !setup.off },
        } as Ruleset;
    },
};

export const MECHANIC_WAY: Way = {
    name: 'ready mechanic',
    differs: {
        'a dormant creature still strikes': {
            strikes: { d: 0 },
            reason: 'abilities of a dormant creature do not run',
        },
        'provoked while switched off': {
            strikes: { d: 0, a: 0 },
            reason: 'the switched off mechanic is absent from the battle',
        },
    },
    rules: (base, setup = {}) => {
        const rules = presetRules(base, setup);

        const ready = setup.removed
            ? []
            : [
                  {
                      ...READY_MECHANICS.opportunity.build(rules),
                      enabled: !setup.off,
                  },
              ];

        return {
            ...rules,
            system: {
                ...rules.system,
                modules: rules.system.modules?.filter(
                    (m) => m !== 'opportunity'
                ),
            },
            customMechanics: {
                list: [...rules.customMechanics.list, ...ready],
            },
        };
    },
};

export const MAP: BattleMapConfig = {
    cols: 10,
    rows: 8,
    background: null,
    opacity: 0.3,
};

export const HEX: BattleMapConfig = { ...MAP, gridType: 'hex' };

/** Closes the edges between the pairs of adjacent cells */
export const walled = (
    map: BattleMapConfig,
    ...pairs: [GridPoint, GridPoint][]
): BattleMapConfig => ({
    ...map,
    walls: pairs.map(([a, b]) => {
        const key = edgeKeyBetween(map.gridType ?? 'square', a, b);

        if (!key) throw new Error('the cells are not adjacent');

        return key;
    }),
});

export const at = (x: number, y: number): GridPoint => ({ x, y });

export const CLUB: BattleAttack = {
    id: 'club',
    name: 'Палиця',
    type: 'melee',
    attackBonus: 6,
    damageDice: '1d6',
    damageType: 'bludgeoning',
};

export const GLAIVE: BattleAttack = {
    ...CLUB,
    id: 'glaive',
    name: 'Глефа',
    damageDice: '1d10',
    damageType: 'slashing',
    properties: 'reach',
};

export const PIKE: BattleAttack = {
    ...CLUB,
    id: 'pike',
    name: 'Піка',
    damageType: 'piercing',
    reachCells: 3,
};

export interface Seat extends UnitSpec {
    at: GridPoint;
    size?: number;
    speed?: number;
    change?: (p: BattleParticipant) => BattleParticipant;
}

export function seated(rules: Ruleset, seat: Seat): BattleParticipant {
    return place(unit(rules, seat), seat);
}

export function place(
    p: BattleParticipant,
    { at: position, size, speed = 30, change }: Omit<Seat, 'id'>
): BattleParticipant {
    const placed = {
        ...p,
        combatStats: {
            ...p.combatStats,
            speed,
            ...(size && { gridSize: size }),
        },
        battleData: { ...p.battleData, position },
    };

    return change ? change(placed) : placed;
}

type Battle = Partial<BattleParticipant['battleData']>;

export const data =
    (over: Battle) =>
    (p: BattleParticipant): BattleParticipant => ({
        ...p,
        battleData: { ...p.battleData, ...over },
    });

export const marked = (type: string) => (p: BattleParticipant) =>
    data({
        activeEffects: [
            ...p.battleData.activeEffects,
            makeEffect(type, {
                type: 'debuff',
                effects: [{ type, value: 1 }],
            }),
        ],
    })(p);

export const condition =
    (rules: Ruleset, key: string, sourceId: string) =>
    (p: BattleParticipant): BattleParticipant =>
        applyCondition5e([p], p.basicInfo.id, {
            key,
            rounds: 3,
            source: { participantId: sourceId, name: sourceId },
            sourceName: sourceId,
            timedKey: key,
            round: 1,
            rules,
        }).participants[0];

const where = ({ basicInfo, battleData }: BattleParticipant) => ({
    id: basicInfo.id,
    at: battleData.position
        ? `${battleData.position.x},${battleData.position.y}`
        : '',
    used: battleData.movementUsed ?? 0,
});

export class MapFight extends Fight {
    readonly places: ReturnType<typeof where>[][] = [];

    constructor(
        rules: Ruleset,
        participants: BattleParticipant[],
        map: BattleMapConfig = MAP,
        seed = 7
    ) {
        super(rules, participants, seed);
        this.ctx = { ...this.ctx, meta: { ...this.ctx.meta, map } };
    }

    override async run(...args: Parameters<Fight['run']>) {
        const step = await super.run(...args);

        this.places.push(this.ctx.participants.map(where));

        return step;
    }

    move(to: GridPoint, id = this.current.basicInfo.id, free?: boolean) {
        return this.run((ctx) =>
            moveMutation(ctx, { participantId: id, to, free })
        );
    }

    digest(): string {
        return digestOf([...this.steps, ...this.places]);
    }

    /** What the table cases record: one entry per step */
    story() {
        return this.steps.map((step, i) => ({
            events: step.events.map(line),
            at: this.places[i].map(
                (p) => `${p.id} ${p.at}${p.used ? ` used ${p.used}` : ''}`
            ),
            reacted: step.participants
                .filter((p) => p.flags.hasUsedReaction)
                .map((p) => p.id),
            rng: step.rngCalls,
        }));
    }
}

interface HpChange {
    participantId: string;
    oldHp: number;
    newHp: number;
}

export function critOf(
    event: Fight['steps'][number]['events'][number]
): { id: number; type: string } | undefined {
    return (
        event.details?.actionDetails as
            | { criticalEffect?: { id: number; type: string } }
            | undefined
    )?.criticalEffect;
}

function line(e: Fight['steps'][number]['events'][number]): string {
    const hp = ((e.hpChanges ?? []) as HpChange[])
        .map((c) => `${c.participantId} ${c.oldHp}->${c.newHp}`)
        .join(', ');

    const crit = critOf(e);

    return [
        e.type,
        `${e.actorId ?? ''}>${((e.targets ?? []) as { participantId: string }[]).map((t) => t.participantId).join('+')}`,
        hp,
        crit ? `${crit.type} crit ${crit.id}` : '',
        e.type === 'ability' || !e.actorId ? e.resultText : '',
    ]
        .filter((part) => part && part !== '>')
        .join(' | ');
}
