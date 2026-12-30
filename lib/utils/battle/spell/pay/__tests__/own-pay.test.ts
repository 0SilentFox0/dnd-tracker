import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { d6OwnPay, d6poolWith } from '@/lib/__tests__/fixtures/d6pool/extended';
import { ParticipantSourceType } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import {
    copyKey,
    MANA_KEY,
    spellUseKey,
} from '@/lib/utils/battle/spell/pay/keys';
import { canAfford, payOptions } from '@/lib/utils/battle/spell/pay/reader';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { layerRollDue } from '@/lib/utils/battle/spell/pay/roll';
import {
    halvable,
    spendShare,
    testFailShare,
} from '@/lib/utils/battle/spell/pay/share';
import { spellUnits } from '@/lib/utils/battle/spell/pay/units';
import {
    payBlockReason,
    spellCounter,
    spellPriceTag,
    testFailLine,
} from '@/lib/utils/battle/view/magic';
import { quickCast } from '@/lib/utils/battle/view/quick-cast';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    reserveOf,
    unitPrices,
} from '@/lib/utils/rules/magic-layers/convert/reserve';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => d6poolWith({ magic: { ownPay: d6OwnPay } }),
}));

const PAYMENTS: MagicLayersRules['payment'][] = [
    'system',
    'mana',
    'copies',
    'charges',
    'health',
    'scale',
    'none',
];

const CASES = PAYMENTS.flatMap((payment) =>
    (['refuse', 'health'] as const).map(
        (shortfall) => [payment, shortfall] as const
    )
);

const withLayers = (layers: Partial<MagicLayersRules>): Ruleset => ({
    ...DEFAULT_RULES,
    magicLayers: { ...DEFAULT_RULES.magicLayers, ...layers },
});

const own = { id: 'edge-bolt', level: 1 };

const other = { id: 'bolt', level: 1 };

function hero(rules: Ruleset, edge = 2): BattleParticipant {
    const p = makeParticipant({ id: 'h', hp: 30, maxHp: 30 });

    const built = withMagicLayer(
        {
            ...p,
            spellcasting: {
                ...p.spellcasting,
                spellSlots: { '1': { max: 2, current: 2 } },
                knownSpells: ['bolt', 'edge-bolt'],
            },
        },
        {
            rules,
            stored: {
                copies: { '1:edge-bolt': 1, '1:bolt': 1 },
                charges: {},
            },
            levels: { bolt: 1, 'edge-bolt': 1 },
            names: { bolt: 'Bolt', 'edge-bolt': 'Edge bolt' },
            own: new Set(['edge-bolt']),
        }
    );

    return {
        ...built,
        battleData: {
            ...built.battleData,
            pools: {
                ...built.battleData.pools,
                edge: { label: 'edge', max: edge, rest: 'long' },
            },
        },
    };
}

const edgeUsed = (p: BattleParticipant) =>
    p.battleData.abilityUsage?.edge?.battle ?? 0;

/** Everything of the caster the campaign's payment could touch */
const reserveState = (p: BattleParticipant) => {
    const { edge: _, ...rest } = p.battleData.abilityUsage ?? {};

    return {
        hp: p.combatStats.currentHp,
        slots: p.spellcasting.spellSlots,
        usage: rest,
    };
};

describe.each(CASES)('own pay under %s, shortfall %s', (payment, shortfall) => {
    const rules = withLayers({ payment, shortfall });

    it('takes a point of the base and nothing else', () => {
        const p = hero(rules);

        const after = spendShare(rules, p, own, castChoice(rules, own));

        expect(edgeUsed(after)).toBe(1);
        expect(reserveState(after)).toEqual(reserveState(p));
    });

    it('refuses on an empty pool and offers no health', () => {
        const p = hero(rules, 0);

        expect(canAfford(rules, p, own)).toBe(false);
        expect(payOptions(rules, p, own)).toEqual([]);
        expect(
            castResourceOf(rules, p, own)?.canCast(p, castChoice(rules, own)).ok
        ).toBe(false);
    });

    it('leaves the other spells to the campaign', () => {
        const p = hero(rules);

        const after = spendShare(rules, p, other, castChoice(rules, other));

        expect(edgeUsed(after)).toBe(0);
    });

    it('takes the whole point where half is asked, and nothing for none', () => {
        const p = hero(rules);

        const choice = castChoice(rules, own);

        expect(halvable('half', p, undefined, own, rules)).toBe('full');
        expect(testFailShare(p, undefined, own, rules)).toBe('full');
        expect(edgeUsed(spendShare(rules, p, own, choice, 'half'))).toBe(1);
        expect(edgeUsed(spendShare(rules, p, own, choice, 'none'))).toBe(0);
    });

    it('still asks the roll of the campaign, a failure of half taking all', () => {
        const rolled = withLayers({
            payment,
            shortfall,
            roll: {
                bonus: 0,
                atLeast: 13,
                perLevel: 1,
                fromLevel: 1,
                rolls: 'auto',
                onFail: { cost: 'half', effects: [] },
            },
        });

        const built = hero(rolled);

        const p = {
            ...built,
            basicInfo: {
                ...built.basicInfo,
                sourceType: ParticipantSourceType.CHARACTER,
            },
        };

        expect(layerRollDue(rolled, p, own.level)).not.toBeNull();

        const share = halvable('half', p, undefined, own, rolled);

        expect(
            edgeUsed(spendShare(rolled, p, own, castChoice(rolled, own), share))
        ).toBe(1);
    });

    it('names no price', () => {
        const p = hero(rules);

        expect(spellPriceTag(rules, p, own)).toBeUndefined();
        expect(spellCounter(rules, p, own)).toBeUndefined();
        expect(payBlockReason(rules, hero(rules, 0), own)).toBeUndefined();
        expect(testFailLine(rules, p, own, undefined)).toBeUndefined();
    });
});

describe('the quick card', () => {
    const card = { ...own, cost: 'action' } as unknown as BookSpell;

    it.each([
        [2, true],
        [0, false],
    ])('with %s points of the pool is live: %s', (edge, affordable) => {
        const rules = withLayers({ payment: 'system' });

        const p = hero(rules, edge);

        expect(p.spellcasting.layer).toBeUndefined();
        expect(quickCast(p, card, rules).affordable).toBe(affordable);
    });
});

describe('no reserve of the campaign is kept for it', () => {
    it('neither copies nor charges', () => {
        const copies = withLayers({ payment: 'copies' });

        const charges = withLayers({ payment: 'charges' });

        expect(Object.keys(hero(copies).battleData.pools ?? {})).not.toContain(
            copyKey(1, 'edge-bolt')
        );
        expect(
            spellUnits(hero(charges), charges.magicLayers).map((u) => u.key)
        ).toEqual([spellUseKey('bolt')]);
    });

    it('so a change of payment does not carry it over', () => {
        const mana = withLayers({ payment: 'mana' });

        const copies = withLayers({ payment: 'copies' });

        const reserve = reserveOf(
            hero(copies),
            copies,
            unitPrices(mana, copies)
        );

        expect(JSON.stringify(reserve)).not.toContain('edge-bolt');
        expect(hero(mana).battleData.pools).toHaveProperty(MANA_KEY);
    });
});
