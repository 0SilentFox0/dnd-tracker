import { describe, expect, it } from 'vitest';

import { allConflicts } from '../all';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { buildStarter } from '@/lib/utils/rules/scales/starters';
import type { Ruleset } from '@/lib/utils/rules/schema';

const mechanic = {
    id: 'm',
    name: 'M',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'm',
        name: 'M',
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'extraTurn' }],
    },
};

const scale = buildStarter('fatigue', (key) => key, new Set());

const broken: Ruleset = {
    ...DEFAULT_RULES,
    customMechanics: {
        list: [mechanic, { ...mechanic, id: 'm2' }] as never,
    },
    scales: { list: [{ ...scale, recovery: [] }] },
    actionBudgets: {
        ...DEFAULT_RULES.actionBudgets,
        mode: 'own',
    },
    encounters: { ...DEFAULT_RULES.encounters, balance: 'xp' },
    magicLayers: { ...DEFAULT_RULES.magicLayers, payment: 'none' },
};

const magic = {
    abilities: [{ name: 'Sage', uses: ['slots' as const] }],
    hasTable: true,
};

const sectionsOf = (facts: Parameters<typeof allConflicts>[1]) => [
    ...new Set(allConflicts(broken, facts).map((c) => c.section)),
];

describe('allConflicts', () => {
    it('collects a conflict of every section', () => {
        expect(sectionsOf({ magic })).toEqual([
            'customMechanics',
            'scales',
            'magicLayers',
            'actionBudgets',
        ]);
    });

    it('shows the rest while the facts are on their way', () => {
        expect(sectionsOf({})).toEqual([
            'customMechanics',
            'scales',
            'actionBudgets',
        ]);
    });

    it('is empty for untouched rules', () => {
        expect(allConflicts(DEFAULT_RULES, {})).toEqual([]);
    });
});
