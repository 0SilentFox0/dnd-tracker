import { D6POOL_RESOLVED, D6POOL_SLOT } from './definition';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { poolLeft } from '@/lib/utils/abilities/engine/core/run/usage';
import { type Degree, isPass } from '@/lib/utils/battle/common/degree';
import { noSaves } from '@/lib/utils/battle/saves/none';
import type { RuleSystemSaves } from '@/lib/utils/battle/saves/types';
import { takeFromPool } from '@/lib/utils/battle/spell/pay/pool-use';
import { rollDie } from '@/lib/utils/common/dice';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { budgetRow } from '@/lib/utils/rules/action-budgets/defaults';
import type { ResolvedRuleSystem } from '@/lib/utils/rules/systems';
import type { RuleSystemCombat } from '@/lib/utils/rules/systems/types/combat';
import type { SystemLimits } from '@/lib/utils/rules/systems/types/limits';
import type {
    RuleSystemMagic,
    RuleSystemMagicResource,
} from '@/lib/utils/rules/systems/types/magic';

export const d6Degree: NonNullable<RuleSystemCombat['degree']> = ({
    total,
    target,
    natural,
}) => {
    const step =
        total >= target + 3
            ? 3
            : total >= target
              ? 2
              : total <= target - 3
                ? 0
                : 1;

    const shift = natural === 6 ? 1 : natural === 1 ? -1 : 0;

    return Math.min(3, Math.max(0, step + shift)) as Degree;
};

/** Damage share of a degree, from the critical failure to the critical success */
const DEGREE_FACTOR = [2, 1, 0.5, 0] as const;

/** Takes 1 off all damage; a target marked `weak` takes 2 more instead */
export const d6Mitigate: NonNullable<RuleSystemCombat['mitigate']> = ({
    target,
    amount,
}) => {
    const weak = (
        D6POOL_SLOT.read(target.battleData.system) as
            | { weak?: true }
            | undefined
    )?.weak;

    const value = weak ? 2 : -1;

    return {
        amount: amount + value,
        steps: [
            { key: 'd6pool-soak', value, label: 'd6 soak', side: 'target' },
        ],
    };
};

/** `edge-bolt` is paid with a point of the edge pool, whatever the campaign pays spells with */
export const D6POOL_EDGE_PAY: RuleSystemMagicResource = {
    picksSlot: () => false,
    canCast: (p) =>
        (poolLeft(p, 'edge') ?? 0) > 0
            ? { ok: true }
            : { ok: false, error: 'no edge left' },
    spend: (p) => takeFromPool(p, 'edge', 1),
    slotKeyFor: () => undefined,
    hasAvailable: (p) => (poolLeft(p, 'edge') ?? 0) > 0,
};

export const d6OwnPay: NonNullable<RuleSystemMagic['ownPay']> = ({ id }) =>
    id === 'edge-bolt' ? D6POOL_EDGE_PAY : undefined;

/** d6 saves judged by degrees: one die against the DC */
export const D6POOL_SAVES: RuleSystemSaves = {
    ...noSaves,
    absent: undefined,
    roll: ({ presetRoll, rng, dc = 4 }) => {
        const roll = presetRoll ?? rollDie(6, rng);

        return {
            roll,
            rolls: [roll],
            mod: 0,
            bonus: 0,
            total: roll,
            success: roll >= dc,
            mode: 'normal',
            autoFail: false,
        };
    },
    verdict: ({ result, dc = 4, turned, target }) => {
        const rolled = d6Degree({
            total: result.total,
            target: dc,
            natural: result.roll,
            rules: DEFAULT_RULES,
        });

        const degree = turned ? 2 : rolled;

        return {
            success: isPass(degree),
            degree,
            damageFactor: DEGREE_FACTOR[degree],
            line: textRef('battleLog.diceBonus', {
                who: target.basicInfo.name,
                list: `degree ${degree}`,
            }),
        };
    },
};

/** The d6pool base with some hooks replaced */
export const d6poolWith = (patch: {
    combat?: Partial<RuleSystemCombat>;
    magic?: Partial<RuleSystemMagic>;
    limits?: SystemLimits;
}): ResolvedRuleSystem => ({
    ...D6POOL_RESOLVED,
    ...(patch.limits && { limits: patch.limits }),
    combat: { ...D6POOL_RESOLVED.combat, ...patch.combat },
    magic: { ...D6POOL_RESOLVED.magic, ...patch.magic },
});

/** Every optional hook at once; grows with the core's seams */
export const D6POOL_EXTENDED: ResolvedRuleSystem = d6poolWith({
    magic: { ownPay: d6OwnPay },
    limits: {
        spellRank: { min: 0, max: 3 },
        dc: { min: 1, max: 12 },
        unitLevel: { min: 0, max: 10 },
        actionAmount: { max: 2 },
    },
    combat: {
        degree: d6Degree,
        mitigate: d6Mitigate,
        saves: D6POOL_SAVES,
        actionRules: {
            budgets: [budgetRow('main', 0, 2)],
            costs: { move: { budget: 'main', amount: 1 } },
            limits: [],
            moveRest: 'lose',
        },
        actionUses: [
            { use: 'attack', label: 'battle.actions.attack' },
            { use: 'move', label: 'battle.dock.move', move: true },
            { use: 'spell', label: 'battle.uses.spell' },
        ],
        turn: {
            actionsLost: (p) =>
                (
                    D6POOL_SLOT.read(p.battleData.system) as
                        | { lost?: number }
                        | undefined
                )?.lost ?? 0,
        },
    },
});
