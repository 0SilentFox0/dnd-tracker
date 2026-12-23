import { describe, expect, it } from 'vitest';

import { hashJson } from '@/lib/utils/battle/store/stable-json';
import {
    type CapRow,
    planCapExt,
} from '@/scripts/archive/db/lib/backfill-cap-ext-plan';

const legacy = (over: Partial<CapRow> = {}): CapRow => ({
    id: 'a',
    state: { activeEffects: [] },
    snapshot: { combatStats: { moraleCap: 2 }, abilities: {} },
    ...over,
});

describe('planCapExt', () => {
    it('copies the snapshot cap into ext.morale.cap and keeps the rest of the state', () => {
        const { changes } = planCapExt([
            legacy({
                state: {
                    activeEffects: [],
                    system: {
                        key: 'd20',
                        data: { ext: { retaliation: { used: 1 } } },
                    },
                },
            }),
        ]);

        expect(changes).toHaveLength(1);
        expect(changes[0].state).toEqual({
            activeEffects: [],
            system: {
                key: 'd20',
                data: {
                    ext: { retaliation: { used: 1 }, morale: { cap: 2 } },
                },
            },
        });
    });

    it('reads abilities.moraleCap too; combatStats wins when both exist', () => {
        const { changes } = planCapExt([
            legacy({
                id: 'b',
                snapshot: { abilities: { moraleCap: 1 } },
            }),
            legacy({
                id: 'c',
                snapshot: {
                    combatStats: { moraleCap: 3 },
                    abilities: { moraleCap: 1 },
                },
            }),
        ]);

        expect(
            changes.map((c) => [
                c.id,
                (c.state as never as Record<string, never>).system,
            ])
        ).toEqual([
            ['b', { key: 'd20', data: { ext: { morale: { cap: 1 } } } }],
            ['c', { key: 'd20', data: { ext: { morale: { cap: 3 } } } }],
        ]);
    });

    it('leaves rows that already have ext.morale, have no legacy cap, or sit in a foreign slot', () => {
        const done = {
            system: { key: 'd20', data: { ext: { morale: { cap: 3 } } } },
        };

        const { changes, unchanged } = planCapExt([
            legacy({ id: 'x', state: done }),
            legacy({ id: 'y', snapshot: { combatStats: {} } }),
            legacy({
                id: 'z',
                state: { system: { key: 'wfrp', data: { sin: 1 } } },
                snapshot: { combatStats: { moraleCap: 0 } },
            }),
        ]);

        expect(changes).toEqual([]);
        expect(unchanged).toBe(3);
    });

    it('is idempotent: a second pass over the written states changes nothing', () => {
        const first = planCapExt([legacy()]);

        const second = planCapExt([legacy({ state: first.changes[0].state })]);

        expect(first.changes).toHaveLength(1);
        expect(second.changes).toEqual([]);
    });

    it('never touches the snapshot: the change holds only the new state and the old text for the compare-and-set', () => {
        const row = legacy({ raw: '{"activeEffects":[]}' });

        const hash = hashJson(row.snapshot);

        const { changes } = planCapExt([row]);

        expect(Object.keys(changes[0]).sort()).toEqual([
            'before',
            'id',
            'state',
        ]);
        expect(changes[0].before).toBe('{"activeEffects":[]}');
        expect(hashJson(row.snapshot)).toBe(hash);
    });
});
