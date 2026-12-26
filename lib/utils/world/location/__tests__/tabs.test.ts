import { describe, expect, it } from 'vitest';

import { visibleLocationTabs } from '@/lib/utils/world/location/tabs';
import type { RichDoc } from '@/types/campaign/scenario';

const empty: RichDoc = { type: 'doc', content: [] };

const full: RichDoc = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }],
};

const base = {
    facts: { tags: [], fields: [], text: empty },
    inside: empty,
    collected: { childMap: null, markers: [], quests: [] },
};

describe('visibleLocationTabs', () => {
    it('gives the DM all tabs', () => {
        expect(visibleLocationTabs({ ...base, canEdit: true })).toEqual([
            'lore',
            'facts',
            'inside',
        ]);
    });

    it('hides empty facts and inside from players', () => {
        expect(visibleLocationTabs({ ...base, canEdit: false })).toEqual([
            'lore',
        ]);
    });

    it('shows facts for any tag, field or text', () => {
        for (const facts of [
            { ...base.facts, tags: ['a'] },
            { ...base.facts, fields: [{ key: 'k', value: '' }] },
            { ...base.facts, text: full },
        ])
            expect(
                visibleLocationTabs({ ...base, facts, canEdit: false })
            ).toEqual(['lore', 'facts']);
    });

    it('shows inside for manual text or collected items', () => {
        expect(
            visibleLocationTabs({ ...base, inside: full, canEdit: false })
        ).toEqual(['lore', 'inside']);
        expect(
            visibleLocationTabs({
                ...base,
                canEdit: false,
                collected: {
                    ...base.collected,
                    quests: [{ id: 'q', title: 'Q', status: 'active' }],
                },
            })
        ).toEqual(['lore', 'inside']);
    });
});
