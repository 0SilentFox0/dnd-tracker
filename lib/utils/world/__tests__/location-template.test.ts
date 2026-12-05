import { describe, expect, it } from 'vitest';

import { applyTemplate, suggestTemplate } from '../location-template';

import {
    LOCATION_FIELDS_MAX,
    WORLD_MARKER_ICON_KEYS,
} from '@/lib/constants/world';
import {
    LOCATION_TEMPLATE_KEYS,
    LOCATION_TEMPLATES,
} from '@/lib/constants/world-location-templates';
import en from '@/messages/en/worldLocation.json';
import uk from '@/messages/uk/worldLocation.json';
import type { RichDoc } from '@/types/scenario';
import type { LocationFacts } from '@/types/world-location';

const empty: RichDoc = { type: 'doc', content: [] };

const facts = (keys: string[]): LocationFacts => ({
    tags: ['t'],
    fields: keys.map((key) => ({ key, value: `v-${key}` })),
    text: empty,
});

describe('location templates', () => {
    it.each([
        ['uk', uk],
        ['en', en],
    ])('has %s labels for every key, field and tag', (_l, messages) => {
        const templates = messages.templates as Record<
            string,
            {
                name: string;
                fields: Record<string, string>;
                tags: Record<string, string>;
            }
        >;

        for (const key of LOCATION_TEMPLATE_KEYS) {
            const t = templates[key];

            expect(t.name).toBeTruthy();

            for (const id of LOCATION_TEMPLATES[key].fields)
                expect(t.fields[id]).toBeTruthy();

            for (const id of LOCATION_TEMPLATES[key].tags)
                expect(t.tags[id]).toBeTruthy();
        }
    });

    it('keeps 4-6 unique fields per template', () => {
        for (const key of LOCATION_TEMPLATE_KEYS) {
            const { fields } = LOCATION_TEMPLATES[key];

            expect(fields.length).toBeGreaterThanOrEqual(3);
            expect(fields.length).toBeLessThanOrEqual(6);
            expect(new Set(fields).size).toBe(fields.length);
        }
    });
});

describe('suggestTemplate', () => {
    it('maps every marker icon to a known template', () => {
        for (const icon of WORLD_MARKER_ICON_KEYS) {
            const key = suggestTemplate({ kind: 'point', icon });

            expect(key).not.toBeNull();
            expect(LOCATION_TEMPLATE_KEYS).toContain(key);
        }
    });

    it('suggests region for a zone and nothing for a plain point', () => {
        expect(suggestTemplate({ kind: 'zone', icon: null })).toBe('region');
        expect(suggestTemplate({ kind: 'point', icon: null })).toBeNull();
        expect(suggestTemplate({ kind: 'point', icon: 'unknown' })).toBeNull();
    });
});

describe('applyTemplate', () => {
    it('adds only missing keys, case-insensitively, keeping values', () => {
        const input = facts(['Ruler']);

        const out = applyTemplate(input, ['ruler ', 'Trade', 'trade', '  ']);

        expect(out.fields).toEqual([
            { key: 'Ruler', value: 'v-Ruler' },
            { key: 'Trade', value: '' },
        ]);
        expect(out.tags).toEqual(['t']);
    });

    it('respects the fields limit', () => {
        const keys = Array.from({ length: LOCATION_FIELDS_MAX - 1 }, (_, i) =>
            String(i)
        );

        const out = applyTemplate(facts(keys), ['a', 'b', 'c']);

        expect(out.fields).toHaveLength(LOCATION_FIELDS_MAX);
    });

    it('does not mutate the input', () => {
        const input = facts(['a']);

        const snapshot = JSON.stringify(input);

        applyTemplate(input, ['b']);

        expect(JSON.stringify(input)).toBe(snapshot);
    });
});
