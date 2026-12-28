import { describe, expect, it } from 'vitest';

import { fictionalHero, layerExample, layerFields } from '../cards';
import { magicLayerConflicts, magicUsesOf } from '../conflicts';
import { MAGIC_LAYERS_DEFAULTS } from '../defaults';
import { PAY_CARDS } from '../payment';
import { failPercent } from '../roll';
import { type MagicLayersRules, MagicLayersShape } from '../schema';

import '@/lib/test/install-systems';
import { magicPromptLine } from '@/lib/ai/context/magic-line';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

const rulesWith = (patch: Partial<MagicLayersRules> = {}): Ruleset => ({
    ...parseRules({ system: { key: 'dnd5e' } }),
    magicLayers: { ...MAGIC_LAYERS_DEFAULTS, ...patch },
});

const hero = fictionalHero('Maya');

describe('cards of the payment', () => {
    it('offers the scale, and keeps a stored one alive', () => {
        expect(PAY_CARDS).toContain('scale');

        const rules = rulesWith({
            payment: 'scale',
            scale: { id: 'fatigue', change: 'gain' },
        });

        expect(layerExample(rules, hero, 'Mana').summary.key).toBe(
            'rulesBuilder.magic.preview.scale'
        );
    });

    it('shows only the fields of the chosen payment', () => {
        expect(layerFields(rulesWith().magicLayers)).toMatchObject({
            shortfall: true,
            prices: false,
            healthPrices: false,
            mana: false,
            charges: false,
            recovery: undefined,
        });
        expect(
            layerFields(
                rulesWith({ payment: 'mana', shortfall: 'health' }).magicLayers
            )
        ).toMatchObject({
            prices: true,
            healthPrices: true,
            mana: true,
            recovery: 'mana',
        });
        expect(
            layerFields(rulesWith({ payment: 'health' }).magicLayers)
        ).toMatchObject({ shortfall: false, healthPrices: true });
    });

    it('27 mana is enough for five spells of level 3', () => {
        const example = layerExample(
            rulesWith({ payment: 'mana' }),
            hero,
            'Mana'
        );

        expect(example.summary.values).toMatchObject({
            max: 27,
            price: 5,
            count: 5,
            spellLevel: 3,
        });
        expect(example.cast).toEqual({
            key: 'rulesBuilder.magic.preview.log.paidMana',
            values: {
                name: 'Maya',
                cost: 5,
                pool: 'Mana',
                current: 22,
                max: 27,
            },
        });
    });

    it.each([
        ['copies', 'paidCopy', { count: 9 }],
        ['charges', 'paidCharge', { count: 3 }],
        ['health', 'paidHealth', { price: 5, hp: 32 }],
    ] as const)('casts an example under %s', (payment, log, values) => {
        const example = layerExample(rulesWith({ payment }), hero, 'Mana');

        expect(example.summary.values).toMatchObject(values);
        expect(example.cast?.key).toBe(`rulesBuilder.magic.preview.log.${log}`);
    });

    it('nothing is cast when the system pays or nobody does', () => {
        for (const payment of ['system', 'none'] as const)
            expect(
                layerExample(rulesWith({ payment }), hero, 'Mana').cast
            ).toBeUndefined();
    });

    it('counts the chance to fail a roll', () => {
        const roll = {
            bonus: 5,
            atLeast: 10,
            perLevel: 1,
            fromLevel: 1,
            rolls: 'player' as const,
            onFail: { cost: 'full' as const, effects: [] },
        };

        expect(failPercent(roll, 5, 3)).toBe(35);
        expect(failPercent({ ...roll, fromLevel: 4 }, 5, 3)).toBeUndefined();
    });
});

describe('warnings', () => {
    const facts = { abilities: [], hasTable: true };

    const codes = (
        patch: Partial<MagicLayersRules>,
        extra: Partial<Parameters<typeof magicLayerConflicts>[1]> = {}
    ) =>
        magicLayerConflicts(rulesWith(patch), { ...facts, ...extra }).map(
            (c) => c.code
        );

    it('is silent on the defaults', () => {
        expect(codes({})).toEqual([]);
    });

    it('reads what an ability does with slots and mana', () => {
        expect(
            magicUsesOf({
                effects: [
                    { kind: 'drainSpellSlot' },
                    { kind: 'modifyStat', stat: 'spellSlots' },
                    { kind: 'when', then: [{ kind: 'changeMana' }] },
                ],
            }).sort()
        ).toEqual(['bonus', 'mana', 'slots']);
    });

    it('names abilities that do nothing', () => {
        const abilities = [
            { name: 'Siphon', uses: ['slots' as const] },
            { name: 'Ring', uses: ['bonus' as const] },
            { name: 'Feast', uses: ['mana' as const] },
        ];

        expect(
            magicLayerConflicts(rulesWith({ payment: 'charges' }), {
                ...facts,
                abilities,
            })
        ).toEqual([
            { code: 'noCounterpart', names: ['Ring'] },
            { code: 'noPoolForMana', names: ['Feast'] },
        ]);
        expect(codes({ payment: 'mana' }, { abilities })).toEqual([]);
    });

    it('health above the weakest hero', () => {
        expect(codes({ payment: 'health' }, { lowestMaxHp: 12 })).toEqual([
            'healthTooHigh',
        ]);
        expect(
            codes({ payment: 'health' }, { lowestMaxHp: 12, top: 3 })
        ).toEqual([]);
    });

    it('no slot table to take from, so nothing raises a spell either', () => {
        expect(codes({ payment: 'mana' }, { hasTable: false })).toEqual([
            'noSlotTable',
            'noRaise',
        ]);
    });

    it('a bonus of slots gives an aura no place for a copy', () => {
        const abilities = [{ name: 'Ring', uses: ['bonus' as const] }];

        expect(
            magicLayerConflicts(rulesWith({ payment: 'copies' }), {
                ...facts,
                abilities,
            })
        ).toEqual([{ code: 'noCopyPlace', names: ['Ring'] }]);
    });

    it('a mana maximum that reads a scale of the DM', () => {
        const scales = (visibleTo: 'dm' | 'allies') => ({
            list: [
                ScaleSchema.parse({
                    id: 'doom',
                    name: 'Doom',
                    enabled: true,
                    color: SCALE_COLORS[0],
                    appliesTo: 'all',
                    min: 0,
                    max: 10,
                    start: 0,
                    visibleTo,
                    keep: 'always',
                    recovery: [],
                    fear: false,
                    thresholds: [],
                }),
            ],
        });

        const rules = rulesWith({
            payment: 'mana',
            mana: {
                ...MAGIC_LAYERS_DEFAULTS.mana,
                max: { formula: 'scale_doom + 4' },
            },
        });

        expect(
            magicLayerConflicts({ ...rules, scales: scales('dm') }, facts)
        ).toEqual([{ code: 'manaShowsScale', names: ['Doom'] }]);
        expect(
            magicLayerConflicts({ ...rules, scales: scales('allies') }, facts)
        ).toEqual([]);
    });

    it('a scale that is missing', () => {
        expect(codes({ payment: 'scale' })).toEqual(['scaleOff']);
    });

    it('a roll that cannot be failed', () => {
        const roll = {
            bonus: 30,
            atLeast: 2,
            perLevel: 1,
            fromLevel: 1,
            rolls: 'auto' as const,
            onFail: { cost: 'full' as const, effects: [] },
        };

        expect(codes({ roll })).toEqual(['rollTrivial']);
        expect(codes({ roll: { ...roll, bonus: 0, atLeast: 10 } })).toEqual(
            []
        );
    });
});

describe('AI context', () => {
    it('names the payment only when it differs from the system', () => {
        expect(magicPromptLine(rulesWith())).toBeUndefined();
        expect(magicPromptLine(rulesWith({ payment: 'mana' }))).toContain(
            'mana reserve'
        );
    });

    it('every payment passes the schema the screen saves', () => {
        for (const payment of PAY_CARDS)
            expect(
                MagicLayersShape.safeParse(rulesWith({ payment }).magicLayers)
                    .success
            ).toBe(true);
    });
});
