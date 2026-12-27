import { describe, expect, it } from 'vitest';

import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { actionsOf, reactionsOf } from '@/lib/utils/battle/actions/access';
import { actionReason } from '@/lib/utils/battle/actions/reasons';
import { baseMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import {
    calculateInitiative,
    compareInitiative,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { rollInitiative } from '@/lib/utils/battle/turn/initiative/roll-initiative';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';
import {
    wfrpAbilitiesOf,
    wfrpBaseStats,
} from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const rollRules = {
    ...WFRP_RULES,
    initiative: { ...WFRP_RULES.initiative, mode: 'roll' as const },
};

const chars = (over: {
    i?: number;
    ag?: number;
    move?: number;
}): Characteristics => ({
    ...DEFAULT_CHARACTERISTICS,
    base: {
        ...DEFAULT_CHARACTERISTICS.base,
        i: over.i ?? 30,
        ag: over.ag ?? 30,
    },
    move: over.move ?? 4,
});

const wfrp = (
    id: string,
    over: { i?: number; ag?: number } = {}
): BattleParticipant => {
    const base = createMockParticipant();

    const c = chars(over);

    const { initiative } = wfrpBaseStats({ characteristics: c });

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id },
        abilities: {
            ...base.abilities,
            ...wfrpAbilitiesOf(c),
            baseInitiative: initiative,
            initiative,
        },
    };
};

describe('wfrp initiative', () => {
    it('static mode is the Initiative characteristic', () => {
        expect(
            calculateInitiative(wfrp('a', { i: 42 }), undefined, {
                rules: WFRP_RULES,
            })
        ).toBe(42);
    });

    it('roll mode is I + d10', () => {
        const rng = () => 0.45;

        expect(
            calculateInitiative(wfrp('a', { i: 42 }), undefined, {
                rules: rollRules,
                rng,
            })
        ).toBe(42 + 5);
    });

    it('rollInitiative reports d10 sides and I + d10 totals', () => {
        const out = rollInitiative(
            [wfrp('a', { i: 42 }), wfrp('b', { i: 30 })],
            () => 0.95,
            rollRules
        );

        expect(out.rolls).toEqual([
            { id: 'a', roll: 10, sides: 10, total: 52 },
            { id: 'b', roll: 10, sides: 10, total: 40 },
        ]);
        expect(out.participants.map((p) => p.basicInfo.id)).toEqual(['a', 'b']);
    });

    it('ties break by Agility', () => {
        const a = wfrp('a', { i: 30, ag: 45 });

        const b = wfrp('b', { i: 30, ag: 35 });

        expect(
            [b, a]
                .sort((x, y) => compareInitiative(x, y, WFRP_RULES))
                .map((p) => p.basicInfo.id)
        ).toEqual(['a', 'b']);
    });

    it('d20 path is unchanged', () => {
        const out = rollInitiative(
            [createMockParticipant()],
            () => 0.5,
            DEFAULT_RULES
        );

        expect(out.rolls[0].sides).toBe(20);
    });
});

describe('wfrp action economy', () => {
    const cunning = (p: BattleParticipant) =>
        grantPassive(
            p,
            [{ kind: 'flag', flag: 'cunningAction' }],
            'Cunning Action'
        );

    it('core actions are off in wfrp (empty catalog), available in d20', () => {
        const wf = cunning(wfrp('a'));

        const actions = actionsOf(WFRP_RULES);

        expect(actions.catalog).toEqual({});
        expect(actions.enabled(WFRP_RULES)).toBe(false);
        expect(actions.available('dash', wf, [wf], null, WFRP_RULES).ok).toBe(
            false
        );

        const d = cunning(createMockParticipant());

        expect(
            actionsOf(DEFAULT_RULES).available(
                'dash',
                d,
                [d],
                null,
                DEFAULT_RULES
            ).ok
        ).toBe(true);
    });

    it('reactions are blocked in wfrp only', () => {
        expect(reactionsOf(WFRP_RULES).blocker(wfrp('a'), WFRP_RULES)).toEqual(
            actionReason('noReaction')
        );
        expect(
            reactionsOf(DEFAULT_RULES).blocker(
                createMockParticipant(),
                DEFAULT_RULES
            )
        ).toBeNull();
    });
});

describe('wfrp speed', () => {
    it('speed is walk yards * 3 feet, giving walkYd / 2 cells', () => {
        const { speed } = wfrpBaseStats({
            characteristics: chars({ move: 4 }),
        });

        expect(speed).toBe(24);

        const p = {
            ...wfrp('a'),
            combatStats: { ...wfrp('a').combatStats, speed },
        };

        expect(baseMovement(p, WFRP_RULES)).toBe(4);
    });
});
