import { describe, expect, it } from 'vitest';

import { sheetMagic } from '../magic-layer';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { copyKey, MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { withVeiledLayer } from '@/lib/utils/battle/view/redaction/scales';
import { scaleHero, scaleRules, SECRET } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import { DEFAULT_PRICES } from '@/lib/utils/rules/magic-layers/defaults';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';
import type { BookSpell } from '@/types/content/spells';

const rules = parseRules({ system: { key: 'dnd5e' } });

const spells: BookSpell[] = [
    { id: 'bolt', name: 'Bolt', level: 1, executionMode: 'utility' },
    { id: 'ward', name: 'Ward', level: 2, executionMode: 'utility' },
];

const pool = (max: number) => ({ label: '', max, rest: 'long' as const });

function hero(
    layer: Partial<CastLayer> | null,
    pools: Record<string, ReturnType<typeof pool>> = {},
    used: Record<string, number> = {}
): BattleParticipant {
    const p = makeParticipant({ id: 'c', hp: 20 });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            knownSpells: ['bolt', 'ward'],
            ...(layer && {
                layer: {
                    pay: 'mana',
                    prices: [...DEFAULT_PRICES],
                    healthPrices: [...DEFAULT_PRICES],
                    shortfall: 'refuse',
                    top: 2,
                    raise: false,
                    ...layer,
                },
            }),
        },
        battleData: {
            ...p.battleData,
            pools,
            abilityUsage: Object.fromEntries(
                Object.entries(used).map(([key, n]) => [
                    key,
                    { battle: n, round: 0, turn: 0 },
                ])
            ),
        },
    };
}

const magicOf = (p: BattleParticipant, casts = true) =>
    sheetMagic(p, rules, {
        spells,
        casts,
        translate: (ref) =>
            ref.params
                ? `${ref.message} ${JSON.stringify(ref.params)}`
                : ref.message,
    }).magicLayer;

describe('sheetMagic', () => {
    it('adds nothing for an unmarked hero', () => {
        expect(magicOf(hero(null))).toBeUndefined();
    });

    it('gives the mana left and the price of each spell', () => {
        const layer = magicOf(
            hero({}, { [MANA_KEY]: pool(6) }, { [MANA_KEY]: 3 })
        )!;

        expect(layer.pool).toMatchObject({ current: 3, max: 6, name: 'abilityText.derived.defaultMana' });
        expect(layer.casts?.bolt?.options.map((o) => o.key)).toEqual(['pay:1']);
        expect(layer.casts?.bolt?.options[0]?.label).toContain('"cost":2');
    });

    it('prices spells by every payment with an amount, never a copy', () => {
        const priced = magicOf(hero({}, { [MANA_KEY]: pool(6) }))!;

        expect(priced.prices?.ward).toContain('"cost":3');
        expect(magicOf(hero({ pay: 'copies' }))!.prices).toBeUndefined();
        expect(magicOf(hero({ pay: 'system' }))!.prices).toEqual({});
    });

    it('says why a spell cannot be paid', () => {
        const layer = magicOf(
            hero({}, { [MANA_KEY]: pool(2) }, { [MANA_KEY]: 1 })
        )!;

        expect(layer.casts?.bolt?.options).toEqual([]);
        expect(layer.casts?.bolt?.reason).toContain(
            'battleWizards.spell.pay.notEnough'
        );
        expect(layer.casts?.bolt?.reason).toContain('"need":2,"have":1');
    });

    it('offers health beside the refused payment', () => {
        const layer = magicOf(
            hero({ shortfall: 'health' }, { [MANA_KEY]: pool(1) })
        )!;

        expect(layer.casts?.bolt?.options).toEqual([
            expect.objectContaining({ key: 'hp:1', health: true }),
        ]);
        expect(layer.casts?.bolt?.reason).toBeDefined();
    });

    it('lists prepared copies with what is spent', () => {
        const key = copyKey(1, 'bolt');

        const layer = magicOf(
            hero(
                { pay: 'copies', places: { 1: 3 } },
                { [key]: pool(2) },
                { [key]: 1 }
            )
        )!;

        expect(layer.capacity).toEqual({ 1: 3 });
        expect(layer.copies).toEqual([
            {
                key: '1:bolt',
                spellId: 'bolt',
                name: 'Bolt',
                level: 1,
                total: 2,
                left: 1,
            },
        ]);
        expect(layer.casts?.ward?.reason).toBe(
            'battleWizards.spell.pay.noCopy'
        );
    });

    it('counts the uses of every leveled spell', () => {
        const layer = magicOf(hero({ pay: 'charges' }), false)!;

        expect(layer.uses?.map((u) => [u.spellId, u.left, u.uses])).toEqual([
            ['bolt', 3, 3],
            ['ward', 3, 3],
        ]);
        expect(layer.casts).toBeUndefined();
    });

    it('a scale refusal names no scale', () => {
        const layer = magicOf(hero({ pay: 'scale' }))!;

        expect(layer.casts?.bolt?.reason).toBe('battleWizards.spell.pay.noScale');
    });

    it('a hidden scale offers a cast with no number to the owner', () => {
        const secret = scaleRules();

        const p = withVeiledLayer(
            scaleHero(hero(null), secret),
            secret
        );

        const layer = sheetMagic(p, secret, {
            spells,
            casts: true,
            translate: (ref) => JSON.stringify(ref),
        }).magicLayer;

        expect(layer?.casts?.bolt?.options.map((o) => o.key)).toEqual([
            'pay:1',
        ]);
        expect(JSON.stringify(layer)).not.toMatch(SECRET);
    });

    it('outside battle only a kept scale asks a price', () => {
        const brief = scaleRules('all', { keep: 'battle', start: -91 });

        const layer = sheetMagic(scaleHero(hero(null), brief), brief, {
            spells,
            casts: true,
            translate: (ref) => ref.message,
        }).magicLayer;

        expect(layer?.casts?.bolt?.options).toEqual([
            { key: 'pay:1', label: 'battleWizards.spell.pay.veiled' },
        ]);
    });
});
