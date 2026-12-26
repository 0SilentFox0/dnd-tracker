import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: { $queryRaw: vi.fn() } }));

import { findCustomConditionUsage } from '../condition-usage';

import type { CustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import { isConditionUsed } from '@/lib/utils/rules';

const KEY = 'custom:paci' as CustomConditionKey;

const tableOf = ({ sql }: Prisma.Sql) => /FROM "?(\w+)/.exec(sql)?.[1] ?? '';

function fakeDb(rows: Record<string, unknown[]> = {}) {
    const calls: Prisma.Sql[] = [];

    const $queryRaw = vi.fn(async (query: Prisma.Sql) => {
        calls.push(query);

        return rows[tableOf(query)] ?? [];
    });

    return { db: { $queryRaw } as never, calls };
}

describe('findCustomConditionUsage', () => {
    it('groups participants by battle', async () => {
        const { db } = fakeDb({
            battle_participants: [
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
            spells: [{ id: 's1', name: 'Заспокоєння' }],
        });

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
        const { db, calls } = fakeDb();

        await findCustomConditionUsage('c1', KEY, db);

        for (const call of calls) expect(call.values).toContain('%"custom:paci"%');
        expect('"custom:pacified"'.includes('"custom:paci"')).toBe(false);
    });

    it('queries only prepared and active battles', async () => {
        const { db, calls } = fakeDb();

        await findCustomConditionUsage('c1', KEY, db);

        expect(
            calls.find((c) => tableOf(c) === 'battle_participants')?.sql
        ).toContain("IN ('prepared', 'active')");
    });

    it('is unused when all lists are empty', async () => {
        const { db } = fakeDb();

        expect(
            isConditionUsed(await findCustomConditionUsage('c1', KEY, db))
        ).toBe(false);
    });

    it.each([
        ['spells', 'spells'],
        ['units', 'units'],
        ['skills', 'skills'],
        ['artifacts', 'artifacts'],
        ['artifactSets', 'artifact_sets'],
        ['classes', 'classes'],
        ['backgrounds', 'backgrounds'],
        ['races', 'races'],
        ['feats', 'feats'],
        ['statusEffects', 'status_effects'],
    ] as const)(
        'reports %s that reference the condition',
        async (field, table) => {
            const { db } = fakeDb({ [table]: [{ id: 'x1', name: 'Знайдено' }] });

            const usage = await findCustomConditionUsage('c1', KEY, db);

            expect(usage[field]).toEqual([{ id: 'x1', name: 'Знайдено' }]);
            expect(isConditionUsed(usage)).toBe(true);
        }
    );

    it('reads the template rows of every content table', async () => {
        const { db, calls } = fakeDb();

        await findCustomConditionUsage('c1', KEY, db);

        const content = calls.filter(
            (c) => !/^(battle_|status_)/.test(tableOf(c))
        );

        expect(content).toHaveLength(9);

        for (const call of content)
            expect(call.sql).toContain(`FROM "${tableOf(call)}_base"`);
    });
});
