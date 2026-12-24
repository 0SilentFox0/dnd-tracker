import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: { $queryRaw: vi.fn() } }));

import { findCustomConditionUsage } from '../condition-usage';

import type { CustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import { isConditionUsed } from '@/lib/utils/rules';

const E: unknown[][] = Array.from({ length: 11 }, () => []);

const KEY = 'custom:paci' as CustomConditionKey;

function fakeDb(results: unknown[][]) {
    const calls: Prisma.Sql[] = [];

    const $queryRaw = vi.fn(async (query: Prisma.Sql) => {
        calls.push(query);

        return results[calls.length - 1];
    });

    return { db: { $queryRaw } as never, calls };
}

describe('findCustomConditionUsage', () => {
    it('groups participants by battle', async () => {
        const { db } = fakeDb([
            [
                {
                    id: 'b1',
                    name: 'Бій 1',
                    status: 'active',
                    participant: 'Орк',
                },
                {
                    id: 'b1',
                    name: 'Бій 1',
                    status: 'active',
                    participant: 'Ельф',
                },
                {
                    id: 'b2',
                    name: 'Бій 2',
                    status: 'prepared',
                    participant: null,
                },
            ],
            [{ id: 's1', name: 'Заспокоєння' }],
            ...E.slice(2),
        ]);

        const usage = await findCustomConditionUsage('c1', KEY, db);

        expect(usage.battles).toEqual([
            {
                id: 'b1',
                name: 'Бій 1',
                status: 'active',
                participants: ['Орк', 'Ельф'],
            },
            { id: 'b2', name: 'Бій 2', status: 'prepared', participants: [] },
        ]);
        expect(usage.spells).toEqual([{ id: 's1', name: 'Заспокоєння' }]);
        expect(isConditionUsed(usage)).toBe(true);
    });

    it('searches the quoted key so custom:paci does not match custom:pacified', async () => {
        const { db, calls } = fakeDb(E);

        await findCustomConditionUsage('c1', KEY, db);

        for (const call of calls) expect(call.values).toContain('%"custom:paci"%');
        expect('"custom:pacified"'.includes('"custom:paci"')).toBe(false);
    });

    it('queries only prepared and active battles', async () => {
        const { db, calls } = fakeDb(E);

        await findCustomConditionUsage('c1', KEY, db);

        expect(calls[0].sql).toContain("IN ('prepared', 'active')");
    });

    it('is unused when all lists are empty', async () => {
        const { db } = fakeDb(E);

        expect(
            isConditionUsed(await findCustomConditionUsage('c1', KEY, db))
        ).toBe(false);
    });

    it.each([
        ['skills', 3],
        ['artifacts', 4],
        ['artifactSets', 5],
        ['classes', 6],
        ['backgrounds', 7],
        ['races', 8],
        ['feats', 9],
        ['statusEffects', 10],
    ] as const)(
        'reports %s that reference the condition',
        async (field, index) => {
            const results = E.map(() => [] as unknown[]);

            results[index] = [{ id: 'x1', name: 'Знайдено' }];

            const usage = await findCustomConditionUsage(
                'c1',
                KEY,
                fakeDb(results).db
            );

            expect(usage[field]).toEqual([{ id: 'x1', name: 'Знайдено' }]);
            expect(isConditionUsed(usage)).toBe(true);
        }
    );

    it('queries each new table', async () => {
        const { db, calls } = fakeDb(E);

        await findCustomConditionUsage('c1', KEY, db);

        const tables = [
            'skills',
            'artifacts',
            'artifact_sets',
            'classes',
            'backgrounds',
            'races',
            'feats',
        ];

        tables.forEach((table, i) => {
            expect(calls[3 + i].sql).toContain(`FROM "${table}"`);
            expect(calls[3 + i].sql).toContain(`FROM "${table}_base"`);
        });
        expect(calls.at(-1)?.sql).toContain('FROM status_effects');
    });
});
