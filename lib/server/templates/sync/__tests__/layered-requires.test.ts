import { describe, expect, it } from 'vitest';

import { BUNDLE_TABLES } from '@/lib/server/templates/bundle';
import {
    classifyLayered,
    type LayeredEntry,
} from '@/lib/server/templates/sync/layered';
import { layeredSides } from '@/lib/server/templates/sync/layered-apply';
import { emptyState } from '@/lib/server/templates/sync/state';

const table = (key: string) => BUNDLE_TABLES.find((t) => t.key === key)!;

describe('classifyLayered requires', () => {
    it('a changed spell requires the new unit it summons', () => {
        const entries: LayeredEntry[] = [
            {
                t: table('units'),
                key: 'u1',
                source: { id: 'u1', name: 'U' },
                hidden: false,
            },
            {
                t: table('spells'),
                key: 's1',
                source: { id: 's1', name: 'S', summonUnitId: 'u1' },
                baseline: { id: 's1', name: 'S' },
                hidden: false,
            },
        ];

        const items = classifyLayered({ entries, ignored: emptyState() });

        const spell = items.find((i) => i.key === 's1')!;

        expect(spell.status).toBe('updated');
        expect(spell.requires).toEqual([
            { scope: 'units', key: 'u1', name: 'U' },
        ]);
        expect(items.find((i) => i.key === 'u1')!.requires).toEqual([]);
    });
});

describe('layeredSides', () => {
    const row = (name: string) => ({ id: 'u1', name });

    const entry = (part: Partial<LayeredEntry>): LayeredEntry => ({
        t: table('units'),
        key: 'u1',
        source: row('New'),
        hidden: false,
        ...part,
    });

    it('an untouched row is held through the base release', () => {
        expect(
            layeredSides(entry({ baseline: row('Old') }), 'updated')
        ).toEqual({ before: null, after: row('New'), held: row('Old') });
    });

    it('an own row wins over the base one', () => {
        const override = { localId: 'l', row: row('Mine'), sourceHash: null };

        expect(
            layeredSides(entry({ baseline: row('Old'), override }), 'conflict')
        ).toEqual({
            before: row('Mine'),
            after: row('New'),
            held: row('Mine'),
        });
    });

    it('a hidden or a new row is not held', () => {
        const hidden = entry({ baseline: row('Old'), hidden: true });

        expect(layeredSides(hidden, 'deletedLocally').held).toBeNull();
        expect(layeredSides(entry({}), 'new').held).toBeNull();
    });
});
