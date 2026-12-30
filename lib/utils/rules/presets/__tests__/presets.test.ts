import { describe, expect, it } from 'vitest';

import { applyPreset, leftovers } from '../apply';
import {
    offeredPresets,
    type PresetSections,
    type PresetText,
    type RulePresetId,
} from '../catalog';
import { applyStandard } from '../standard';

import '@/lib/test/install-systems';
import { MANIFESTS } from '@/data/templates/manifests';
import { allConflicts } from '@/lib/utils/rules/conflicts/all';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { buildStarter } from '@/lib/utils/rules/scales/starters';
import {
    parseRules,
    type Ruleset,
    RulesetSchema,
} from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

// the last part of a key: whole keys do not fit a stored name
const t: PresetText = (key) => key.slice(key.lastIndexOf('.') + 1);

const rulesOf = (key: string) => parseRules(initialRules({ key }));

const apply = (rules: Ruleset, id: RulePresetId) => {
    const result = applyPreset(rules, id, t);

    if (!result.ok) throw new Error(result.reason);

    return result;
};

const ownMechanic = (id: string) => ({
    id,
    name: id,
    enabled: true,
    appliesTo: 'all' as const,
    ability: {
        id,
        name: id,
        trigger: { event: 'turnStart' as const },
        effects: [{ kind: 'note' as const, text: id }],
    },
});

const withMechanics = (rules: Ruleset, ids: string[]): Ruleset =>
    parseRules({
        ...rules,
        customMechanics: {
            ...rules.customMechanics,
            list: [...rules.customMechanics.list, ...ids.map(ownMechanic)],
        },
    });

const lists = ({ actionBudgets, magicLayers, scales, customMechanics }: Ruleset) => ({
    actionBudgets,
    magicLayers,
    scales: scales.list,
    mechanics: customMechanics.list,
});

const CASES = ['dnd5e', 'homm', 'wfrp'].flatMap((key) =>
    offeredPresets(rulesOf(key)).map(({ id }) => [key, id] as const)
);

describe('offered presets', () => {
    it('follows the capabilities of the system', () => {
        expect(offeredPresets(rulesOf('wfrp')).map((p) => p.id)).toEqual([
            'windsMana',
        ]);
        expect(offeredPresets(rulesOf('homm')).map((p) => p.id)).toEqual([
            'threeActions',
            'manaThreeActions',
            'darkRoad',
        ]);
        expect(offeredPresets(rulesOf('dnd5e')).map((p) => p.id)).toContain(
            'fightingSpirit'
        );
    });
});

describe('presets over a base with actions of its own', () => {
    it('are not offered when they would replace them', () => {
        const rules = rulesOf('homm');

        const { combat } = ruleSystemOf(rules);

        const before = combat.actionRules;

        combat.actionRules = { budgets: [], costs: {}, limits: [] };

        try {
            expect(offeredPresets(rules).map((p) => p.id)).toEqual([
                'darkRoad',
            ]);
        } finally {
            combat.actionRules = before;
        }
    });
});

describe.each(CASES)('%s with %s', (key, id) => {
    const { rules } = apply(rulesOf(key), id);

    it('gives valid rules without conflicts', () => {
        expect(RulesetSchema.safeParse(rules).success).toBe(true);
        expect(
            allConflicts(rules, {
                magic: { abilities: [], hasTable: true },
            }).filter((c) => c.conflict.code !== 'xpNotScaled')
        ).toEqual([]);
    });

    it('changes nothing the second time', () => {
        const again = apply(rules, id);

        expect(again.changed).toEqual([]);
        expect(again.rules).toEqual(rules);
    });
});

describe('one preset after another', () => {
    const ids = offeredPresets(rulesOf('dnd5e')).map((p) => p.id);

    it.each(ids.flatMap((a) => ids.map((b) => [a, b] as const)))(
        '%s then %s leaves only the second',
        (a, b) => {
            const base = rulesOf('dnd5e');

            expect(lists(apply(apply(base, a).rules, b).rules)).toEqual(
                lists(apply(base, b).rules)
            );
        }
    );

    it('keeps and leaves on a mechanic of the DM', () => {
        const rules = withMechanics(rulesOf('dnd5e'), ['mine']);

        for (const id of ids) {
            const next = apply(apply(rules, 'darkRoad').rules, id).rules;

            expect(
                next.customMechanics.list.find((m) => m.id === 'mine')?.enabled
            ).toBe(true);
        }
    });

    it('keeps an entry of a preset the DM changed', () => {
        const dark = apply(rulesOf('dnd5e'), 'darkRoad').rules;

        const changed: Ruleset = {
            ...dark,
            scales: {
                ...dark.scales,
                list: dark.scales.list.map((s) =>
                    s.id === 'psyche' ? { ...s, max: 20 } : s
                ),
            },
        };

        const next = apply(changed, 'threeActions').rules;

        expect(next.scales.list.map((s) => s.id)).toEqual(['psyche']);
        expect(next.customMechanics.list.map((m) => m.id)).not.toContain(
            'dark-road-fatigue'
        );
    });

    it('keeps a ready mechanic the DM added by hand', () => {
        const spirit = apply(rulesOf('dnd5e'), 'fightingSpirit').rules;

        const byHand: Ruleset = {
            ...rulesOf('dnd5e'),
            customMechanics: {
                ...spirit.customMechanics,
                list: spirit.customMechanics.list.filter(
                    (m) => m.ready === 'counterBlow'
                ),
            },
        };

        const next = apply(byHand, 'threeActions');

        expect(next.rules.customMechanics.list.map((m) => m.ready)).toEqual([
            'counterBlow',
        ]);
        expect(next.removed).toEqual({ scales: [], mechanics: [] });
    });

    it.each([
        ['renamed', { name: 'mine now' }],
        ['disabled', { enabled: false }],
        ['edited', { appliesTo: 'all' as const }],
    ])('keeps a %s entry of the preset before, drops the rest', (_, patch) => {
        const dark = apply(rulesOf('dnd5e'), 'darkRoad').rules;

        const changed: Ruleset = {
            ...dark,
            customMechanics: {
                ...dark.customMechanics,
                list: dark.customMechanics.list.map((m) =>
                    m.id === 'dark-road-psyche' ? { ...m, ...patch } : m
                ),
            },
        };

        const { rules } = apply(changed, 'threeActions');

        expect(rules.customMechanics.list.map((m) => m.id)).toEqual([
            'opportunity',
            'dark-road-psyche',
        ]);
        // the kept mechanic still reads its scale
        expect(rules.scales.list.map((s) => s.id)).toEqual(['psyche']);
    });

    it('removes nothing of a preset with an entry missing', () => {
        const dark = apply(rulesOf('dnd5e'), 'darkRoad').rules;

        const partial: Ruleset = {
            ...dark,
            customMechanics: {
                ...dark.customMechanics,
                list: dark.customMechanics.list.filter(
                    (m) => m.id !== 'dark-road-fatigue'
                ),
            },
        };

        expect(apply(partial, 'threeActions').removed).toEqual({
            scales: [],
            mechanics: [],
        });
    });

    it('names what leaves the rules', () => {
        const dark = apply(rulesOf('dnd5e'), 'darkRoad').rules;

        const { removed } = apply(dark, 'threeActions');

        expect(removed.scales.map((s) => s.id)).toEqual(['fatigue', 'psyche']);
        expect(removed.mechanics.map((m) => m.id)).toEqual([
            'dark-road-fatigue',
            'dark-road-psyche',
        ]);
    });

    it('takes a free id where a scale of the DM holds one', () => {
        const base = rulesOf('dnd5e');

        const mine = buildStarter('fatigue', (key) => key, new Set());

        const { rules } = apply(
            { ...base, scales: { ...base.scales, list: [mine] } },
            'darkRoad'
        );

        expect(rules.scales.list.map((s) => s.id)).toEqual([
            'fatigue',
            'fatigue_2',
            'psyche',
        ]);
        expect(
            JSON.stringify(
                rules.customMechanics.list.find(
                    (m) => m.id === 'dark-road-fatigue'
                )
            )
        ).toContain('"scale":"fatigue_2"');
    });
});

describe('leftovers', () => {
    const [first, second] = ['first', 'second'].map(ownMechanic);

    const rules = withMechanics(rulesOf('dnd5e'), ['first']);

    const built = (...list: (typeof first)[]): Partial<PresetSections> => ({
        actionBudgets: rules.actionBudgets,
        magicLayers: rules.magicLayers,
        customMechanics: { list },
    });

    const ids = (...others: Partial<PresetSections>[]) =>
        leftovers(rules, others).mechanics.map((m) => m.id);

    it('takes a lone entry only where the sections of its preset are in force', () => {
        expect(ids(built(first))).toEqual(['first']);

        const elsewhere = {
            ...built(first),
            magicLayers: { ...rules.magicLayers, shortfall: 'health' as const },
        };

        expect(ids(elsewhere)).toEqual([]);
    });

    it('takes an entry two presets share if either is wholly there', () => {
        expect(ids(built(first, second))).toEqual([]);
        expect(ids(built(first, second), built(first))).toEqual(['first']);
    });
});

describe('limits', () => {
    it('refuses when the mechanics do not fit', () => {
        const rules = withMechanics(
            rulesOf('dnd5e'),
            Array.from({ length: 30 }, (_, i) => `mine-${i}`)
        );

        expect(applyPreset(rules, 'darkRoad', t)).toEqual({
            ok: false,
            reason: 'tooManyMechanics',
        });
    });

    it('refuses when the scales do not fit', () => {
        const base = rulesOf('dnd5e');

        const list = Array.from({ length: 8 }, (_, i) => ({
            ...buildStarter('blank', (key) => key, new Set()),
            id: `mine${i}`,
        }));

        expect(
            applyPreset(
                { ...base, scales: { ...base.scales, list } },
                'darkRoad',
                t
            )
        ).toEqual({ ok: false, reason: 'tooManyScales' });
    });
});

describe('applyStandard', () => {
    it.each(Object.entries(MANIFESTS))(
        'matches the rules of %s',
        async (key, manifest) => {
            const raw = (await import(`@/data/templates/${key}/rules.json`))
                .default;

            const template = parseRules({
                ...raw,
                system: {
                    key: manifest.system,
                    modules: 'modules' in manifest ? manifest.modules : undefined,
                },
            });

            const { rules } = applyStandard(
                apply(template, offeredPresets(template)[0].id).rules
            );

            // the attack names are the campaign's own
            const comparable = ({ defaultAttacks: _, ...rest }: Ruleset) =>
                rest;

            expect(comparable(rules)).toEqual(comparable(template));
        }
    );

    it('switches the own entries of the DM off and keeps them', () => {
        const { rules } = applyStandard(
            withMechanics(rulesOf('dnd5e'), ['mine'])
        );

        expect(
            rules.customMechanics.list.find((m) => m.id === 'mine')?.enabled
        ).toBe(false);
    });
});
