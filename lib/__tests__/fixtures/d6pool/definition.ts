import { textRef } from '@/lib/i18n/text-ref';
import { noMagic } from '@/lib/utils/battle/spell/none';
import { rollDie } from '@/lib/utils/common/dice';
import type {
    ResolvedRuleSystem,
    RuleSystemDefinition,
} from '@/lib/utils/rules/systems';
import { defineSlot } from '@/lib/utils/rules/systems/slot';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';

export interface D6PoolData {
    pool: number;
}

export const D6POOL_SLOT = defineSlot<D6PoolData>('d6pool', (raw) =>
    raw &&
    typeof raw === 'object' &&
    typeof (raw as D6PoolData).pool === 'number'
        ? (raw as D6PoolData)
        : undefined
);

/** Pool points a hero spends between game sessions */
export const EDGE_MAX = 3;

const poolOf = (characteristics: unknown): D6PoolData | undefined =>
    D6POOL_SLOT.read({ key: 'd6pool', data: characteristics });

const d6Roll = (ctx: ResolveAttackCtx): number =>
    ctx.manualRoll ?? rollDie(6, ctx.rng);

const d6Attack = (ctx: ResolveAttackCtx): ResolvedAttack => {
    const roll = d6Roll(ctx);

    const isHit = roll >= 4;

    return {
        isHit,
        lines: [],
        defenseValue: 4,
        attackRoll: {
            isHit,
            isCritical: false,
            isCriticalFail: false,
            totalAttackValue: roll,
            attackBonus: 0,
            advantageUsed: false,
            chosenD20: roll,
        },
    };
};

export const D6POOL_SYSTEM: RuleSystemDefinition = {
    key: 'd6pool',
    progression: {
        hpLabel: {
            prefix: textRef('gameTerms.stats.wounds'),
            chip: textRef('gameTerms.stats.wounds'),
            scale: textRef('battleDm.row.scaleWounds'),
            logChange: textRef('battleLog.details.woundsChange'),
            buffHint: textRef('battleDm.panel.buffHintWounds'),
            debuffHint: textRef('battleDm.panel.debuffHintWounds'),
            revive: textRef('battleDm.revive.messageWounds'),
            edit: {
                hint: textRef('battleDm.tools.pHp.hintWounds'),
                less: textRef('battleDm.row.woundsMinus'),
                more: textRef('battleDm.row.woundsPlus'),
            },
        },
        maxHp: () => ({ total: 10, breakdown: [] }),
    },
    characteristics: {
        persisted: true,
        defaults: () => ({ pool: 3 }),
        isEmpty: (value) =>
            value == null ||
            (typeof value === 'object' && Object.keys(value).length === 0),
        sheetBlock: ({ characteristics }) => {
            const data = poolOf(characteristics);

            return data && D6POOL_SLOT.write(data);
        },
    },
    resources: {
        seed: () => ({ edge: EDGE_MAX }),
        pools: [
            {
                key: 'edge',
                label: textRef('gameTerms.stats.wounds'),
                bound: EDGE_MAX,
                max: () => EDGE_MAX,
                editableBy: 'owner',
                onReset: 'max',
                keepOnRest: true,
            },
        ],
    },
    sheetTest: {
        accepts: (body) => body.kind === 'test',
        roll: ({ character, rng }) => {
            const dice = Array.from(
                { length: poolOf(character.characteristics)?.pool ?? 0 },
                () => rollDie(6, rng)
            );

            const data = { dice, hits: dice.filter((d) => d >= 4).length };

            return { kind: 'system', data, logData: data };
        },
    },
    rest: {
        onSession: (resources) => ({ ...resources, edge: EDGE_MAX }),
    },
    combat: {
        judge: 'client',
        dice: 6,
        participantFields: ({ characteristics }) =>
            D6POOL_SLOT.write(poolOf(characteristics) ?? { pool: 1 }),
        resolveAttack: d6Attack,
        predictRoll: ({ roll }) => (roll.die >= 4 ? 'hit' : 'miss'),
        damage: () => ({}),
        onZeroHp: (ctx) => ({
            participant: ctx.after,
            participants: ctx.participants,
            messages: [],
        }),
        abortedRoll: (ctx) => ({
            ...d6Attack({ ...ctx, manualRoll: ctx.manualRoll ?? 1 }).attackRoll,
            isHit: false,
        }),
        initiative: (p, ctx) => {
            if (ctx.rules.initiative.mode !== 'roll')
                return {
                    total: p.abilities.baseInitiative,
                    roll: null,
                    die: null,
                };

            const roll = rollDie(6, ctx.rng);

            return { total: p.abilities.baseInitiative + roll, roll, die: 6 };
        },
        tieBreak: (p) => p.abilities.initiativeBonus ?? 0,
        hitModel: {
            offense: () => 4,
            defense: () => 4,
            winChance: () => 0.5,
            damage: () => 3,
            refHit: 0.5,
        },
    },
    conditionSet: {
        keys: [],
        labelKey: (key) => key,
        apply: (ps) => ({ participants: ps, messages: [], blocked: true }),
        effectInput: () => null,
    },
    attacks: true,
    items: true,
    inventory: true,
};

/** What the registry hands out for it: for tests that mock the lookup */
export const D6POOL_RESOLVED: ResolvedRuleSystem = {
    ...D6POOL_SYSTEM,
    magic: noMagic,
};
