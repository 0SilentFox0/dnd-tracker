import { describe, expect, it } from 'vitest';

import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import {
    type CareerCtx,
    careerPrice,
} from '@/systems/wfrpcareers/rules/advancement/career';
import { DEFAULT_ADVANCEMENT_RULES as RULES } from '@/systems/wfrpcareers/rules/advancement/defaults';
import {
    planPurchase,
    type PurchaseInput,
} from '@/systems/wfrpcareers/rules/advancement/plan';
import { purchaseModsOf } from '@/systems/wfrpcareers/rules/advancement/talent-mods';

const feat = (...effects: object[]) => ({
    abilities: [{ id: 'a1', trigger: { event: 'passive' }, effects }],
});

const FEATS = new Map([
    [
        'smith',
        feat({ kind: 'wfrpAdvanceMod', skill: 'trade:smith', inCareer: true }),
    ],
    [
        'tongues',
        feat({
            kind: 'wfrpAdvanceMod',
            skill: 'language',
            flatCost: 50,
            exceptSpec: ['magick'],
        }),
    ],
    ['ward', feat({ kind: 'wfrpTalent', talent: 'magicResistance' })],
    ['mage', feat({ kind: 'wfrpSpellList', spellLists: ['Fire'] })],
]);

const ctx: CareerCtx = {
    state: { careerId: 'c', tier: 1, ticks: [] },
    tiers: [
        {
            name: 'T',
            characteristics: [],
            skills: ['athletics'],
            talents: ['ward'],
            trappings: [],
        },
    ],
};

const buy = (over: Partial<PurchaseInput> & Pick<PurchaseInput, 'request'>) =>
    planPurchase({
        characteristics: DEFAULT_CHARACTERISTICS,
        available: 5000,
        rules: RULES,
        careerOnly: true,
        career: ctx,
        now: 't',
        id: 'e1',
        ...over,
    });

const mods = (...ids: string[]) =>
    purchaseModsOf(Object.fromEntries(ids.map((i) => [i, 1])), FEATS);

describe('advance mods of talents', () => {
    it('gifted craftsman: the trade is bought at the career price, no tick', () => {
        const request = { kind: 'skill', key: 'trade:smith' } as const;

        expect(buy({ request })).toEqual({
            ok: false,
            error: 'ADVANCE_OUT_OF_CAREER',
        });

        const r = buy({ request, mods: mods('smith') });

        expect(r.ok && r.entry.cost).toBe(10);
        expect(r.ok && r.entry.tick).toBeUndefined();
    });

    it('tongue for tongues: a language costs 50 at any step, out of career too', () => {
        const request = { kind: 'skill', key: 'language:reikspiel' } as const;

        const first = buy({ request, mods: mods('tongues') });

        expect(first.ok && first.entry.cost).toBe(50);

        const later = buy({
            request,
            mods: mods('tongues'),
            characteristics: {
                ...DEFAULT_CHARACTERISTICS,
                skillAdvances: { 'language:reikspiel': 10 },
            },
        });

        expect(later.ok && later.entry.cost).toBe(50);
    });

    it('tongue for tongues does not touch Language (Magick)', () => {
        const price = (m?: ReturnType<typeof mods>) =>
            careerPrice(ctx, RULES, 'skill', 'language:magick', 10, m);

        expect(price(mods('tongues'))).toEqual(price());
        expect(
            careerPrice(
                ctx,
                RULES,
                'skill',
                'language:reikspiel',
                10,
                mods('tongues')
            ).cost
        ).toBe(50);
    });

    it('Channelling advances exclude Spell Ward, and vice versa', () => {
        const withChannelling = purchaseModsOf({}, FEATS, {
            'channelling:fire': 1,
        });

        expect(
            buy({
                request: { kind: 'talent', key: 'ward' },
                talent: {
                    id: 'ward',
                    xpCost: 100,
                    maxRank: 1,
                    abilities: FEATS.get('ward')?.abilities,
                },
                mods: withChannelling,
            })
        ).toEqual({ ok: false, error: 'EXCLUDED' });
    });

    it('spell ward excludes Channelling and spell talents, and vice versa', () => {
        const buyTalent = (id: string, owned: string[]) =>
            buy({
                request: { kind: 'talent', key: id },
                talent: {
                    id,
                    xpCost: 100,
                    maxRank: 1,
                    abilities: FEATS.get(id)?.abilities,
                },
                mods: mods(...owned),
            });

        expect(
            buy({
                request: { kind: 'skill', key: 'channelling:fire' },
                mods: mods('ward'),
            })
        ).toEqual({ ok: false, error: 'EXCLUDED' });
        expect(buyTalent('mage', ['ward'])).toEqual({
            ok: false,
            error: 'EXCLUDED',
        });
        expect(buyTalent('ward', ['mage'])).toEqual({
            ok: false,
            error: 'EXCLUDED',
        });
        expect(buyTalent('ward', []).ok).toBe(true);
    });

    it('client price (careerPrice) equals the server entry cost', () => {
        const m = mods('smith', 'tongues');

        for (const key of ['trade:smith', 'language:magick', 'athletics']) {
            const r = buy({ request: { kind: 'skill', key }, mods: m });

            if (!r.ok) continue;

            expect(careerPrice(ctx, RULES, 'skill', key, 10, m).cost).toBe(
                r.entry.cost
            );
        }
    });
});
