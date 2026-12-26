import { describe, expect, it } from 'vitest';

import { buildRulesIndex, searchRules } from '../search-index';

import type { SectionMap } from '@/lib/utils/rules/sections';
import en from '@/messages/en/rules.json';

const sections: SectionMap = {
    initiative: { owner: 'd20', group: 'combat', mechanic: true, items: {} },
    morale: {
        owner: 'morale',
        group: 'survival',
        subgroup: 'courage',
        mechanic: true,
        items: {},
    },
    system: { owner: 'core', mechanic: false, items: {} },
};

const TEXTS: Record<string, [string, string]> = {
    initiative: ['Ініціатива', 'Порядок ходів у бою'],
    morale: ['Мораль', 'Втеча загонів'],
    system: ['Система', 'Набір правил'],
};

const index = buildRulesIndex(
    sections,
    Object.keys(sections),
    (key, part) => TEXTS[key][part === 'label' ? 0 : 1]
);

describe('rules search index', () => {
    it('carries group and subgroup, falling back to advanced and the key', () => {
        expect(index.map((e) => [e.key, e.group, e.subgroup])).toEqual([
            ['initiative', 'combat', 'initiative'],
            ['morale', 'survival', 'courage'],
            ['system', 'advanced', 'system'],
        ]);
    });

    it('matches label or description, case-insensitively, all words', () => {
        expect(searchRules(index, 'МОРАЛЬ').map((e) => e.key)).toEqual([
            'morale',
        ]);
        expect(searchRules(index, 'ходів бою').map((e) => e.key)).toEqual([
            'initiative',
        ]);
        expect(searchRules(index, 'ходів втеча')).toEqual([]);
    });

    it('returns everything for a blank query', () => {
        expect(searchRules(index, '  ')).toHaveLength(3);
    });

    it('finds a section by its extra words', () => {
        const withKeywords = buildRulesIndex(
            sections,
            ['morale'],
            (key, part) => TEXTS[key][part === 'label' ? 0 : 1],
            () => 'Відсіч'
        );

        expect(searchRules(withKeywords, 'відсіч')).toHaveLength(1);
    });

    it('leads "retaliation" to the mechanics by the English ready name', () => {
        const withKeywords = buildRulesIndex(
            sections,
            ['morale'],
            (key, part) => TEXTS[key][part === 'label' ? 0 : 1],
            () => en.readyMechanics.counterBlow.name
        );

        expect(searchRules(withKeywords, 'retaliation')).toHaveLength(1);
    });
});
