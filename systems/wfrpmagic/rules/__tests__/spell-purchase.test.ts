import { describe, expect, it } from 'vitest';

import {
    boughtSpellsOf,
    quoteSpell,
    type SpellPurchaseCtx,
} from '@/systems/wfrpmagic/rules/spell-purchase';

import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { type SpellPick, spellXpPrice } from '@/systems/wfrpmagic/rules/spell-picks';
import {
    planPurchase,
    planUndo,
} from '@/systems/wfrpcareers/rules/advancement';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/defaults';

const arcane: SpellPick = {
    source: 'lore-casting-embers',
    lists: ['School of Embers'],
    count: 1,
    xp: 'arcane',
};

const petty: SpellPick = {
    source: 'minor-gift',
    lists: ['Cantrips'],
    count: 3,
    xp: 'petty',
};

const witch: SpellPick = {
    source: 'wild-spark',
    lists: ['Thornwitchery'],
    count: 1,
    xp: 'witch',
};

const ids = (list: string, n: number) =>
    Array.from({ length: n }, (_, i) => `${list}-${i}`);

const ctx = (
    picks: SpellPick[],
    list: string,
    known: number
): SpellPurchaseCtx => ({
    picks,
    known: ids(list, known),
    lists: {
        ...Object.fromEntries(ids(list, known + 1).map((id) => [id, [list]])),
        'x-outside': ['Fenlore'],
    },
});

const buy = (
    spell: SpellPurchaseCtx,
    key: string,
    available = 1000,
    characteristics = DEFAULT_CHARACTERISTICS
) =>
    planPurchase({
        characteristics,
        available,
        request: { kind: 'spell', key },
        rules: DEFAULT_ADVANCEMENT_RULES,
        quoted: quoteSpell(
            spell,
            boughtSpellsOf(characteristics.ledger),
            key
        ),
        now: 'now',
        id: 'e1',
    });

describe('spellXpPrice', () => {
    it.each([
        [arcane, 5, 100],
        [arcane, 6, 200],
        [arcane, 11, 300],
        [arcane, 16, 400],
        [arcane, 21, 500],
        [arcane, 40, 500],
        [petty, 3, 50],
        [petty, 4, 100],
        [petty, 5, 150],
        [witch, 1, 200],
        [witch, 2, 300],
    ])('%o with %i known costs %i', (pick, known, price) => {
        expect(spellXpPrice(pick, known)).toBe(price);
    });
});

describe('planPurchase kind spell (SPELL-2)', () => {
    it('charges the Arcane table: 5 known 100, 6 known 200', () => {
        const at5 = buy(ctx([arcane], 'School of Embers', 5), 'School of Embers-5');

        expect(at5).toMatchObject({ ok: true, entry: { cost: 100, from: 5, to: 6 } });

        const at6 = buy(ctx([arcane], 'School of Embers', 6), 'School of Embers-6');

        expect(at6).toMatchObject({ ok: true, entry: { cost: 200 } });
    });

    it('charges Petty 3 -> 50, 4 -> 100 and Witch 1 -> 200, 2 -> 300', () => {
        expect(buy(ctx([petty], 'Cantrips', 3), 'Cantrips-3')).toMatchObject({
            entry: { cost: 50 },
        });
        expect(buy(ctx([petty], 'Cantrips', 4), 'Cantrips-4')).toMatchObject({
            entry: { cost: 100 },
        });
        expect(buy(ctx([witch], 'Thornwitchery', 1), 'Thornwitchery-1')).toMatchObject({
            entry: { cost: 200 },
        });
        expect(buy(ctx([witch], 'Thornwitchery', 2), 'Thornwitchery-2')).toMatchObject({
            entry: { cost: 300 },
        });
    });

    it('refuses a spell outside the lists, a known one, and a free pick still open', () => {
        const full = ctx([petty], 'Cantrips', 3);

        expect(buy(full, 'x-outside')).toEqual({ ok: false, error: 'UNKNOWN_KEY' });
        expect(buy(full, 'Cantrips-0')).toEqual({ ok: false, error: 'AT_LIMIT' });
        expect(buy(ctx([petty], 'Cantrips', 2), 'Cantrips-2')).toEqual({
            ok: false,
            error: 'FREE_PICK',
        });
        expect(buy({ ...full, picks: [] }, 'Cantrips-3')).toEqual({
            ok: false,
            error: 'UNKNOWN_KEY',
        });
    });

    it('needs the XP', () => {
        expect(buy(ctx([petty], 'Cantrips', 3), 'Cantrips-3', 49)).toEqual({
            ok: false,
            error: 'INSUFFICIENT_XP',
        });
    });

    it('does not count a spell bought with XP against the free picks', () => {
        const first = buy(ctx([petty], 'Cantrips', 3), 'Cantrips-3');

        if (!first.ok) throw new Error('expected ok');

        const again = buy(
            ctx([petty], 'Cantrips', 4),
            'Cantrips-4',
            1000,
            first.next
        );

        expect(again).toMatchObject({ ok: true, entry: { cost: 100 } });
    });

    it('undo pops the entry and leaves everything else', () => {
        const bought = buy(ctx([petty], 'Cantrips', 3), 'Cantrips-3');

        if (!bought.ok) throw new Error('expected ok');

        const undone = planUndo(bought.next);

        expect(undone).toMatchObject({
            ok: true,
            entry: { kind: 'spell', key: 'Cantrips-3', cost: 50 },
        });

        if (undone.ok) expect(undone.next.ledger).toEqual([]);
    });
});
