import { describe, expect, it } from 'vitest';

import { parseGoals } from '@/lib/schemas/characters/goals';
import {
    canAddGoal,
    canCycleGoalStatus,
    canEditGoal,
    mergeDmGoals,
    mergePlayerGoals,
    nextGoalStatus,
    sortGoalsByStatus,
} from '@/lib/utils/characters/goals';
import type { CharacterGoal } from '@/types/characters/state';

const dm: CharacterGoal = {
    id: 'd1',
    text: 'Знайти брата',
    status: 'active',
    author: 'dm',
};

const mine: CharacterGoal = {
    id: 'p1',
    text: 'Повернути лук',
    status: 'active',
    author: 'player',
};

describe('goals', () => {
    it('parseGoals drops only what it cannot read', () => {
        expect(
            parseGoals([
                { ...dm, kind: 'gone' },
                { id: 'x', text: 'Old debt' },
                { id: 'broken' },
            ])
        ).toEqual([
            { ...dm, kind: undefined },
            {
                id: 'x',
                text: 'Old debt',
                status: 'active',
                author: 'player',
            },
        ]);
    });

    it('parseGoals: невалідний JSON → []', () => {
        expect(parseGoals(null)).toEqual([]);
        expect(parseGoals([{ id: 'x' }])).toEqual([]);
        expect(parseGoals([dm])).toEqual([dm]);
    });

    it('гравець не може змінити, видалити чи підробити ціль ДМа', () => {
        const out = mergePlayerGoals(
            [dm, mine],
            [
                { id: 'd1', text: 'Зламано', status: 'done' },
                { id: 'p1', text: 'Повернути лук батька', status: 'done' },
                { id: 'p2', text: 'Нова', status: 'active' },
            ]
        );

        expect(out).toEqual([
            dm,
            {
                id: 'p1',
                text: 'Повернути лук батька',
                status: 'done',
                author: 'player',
            },
            { id: 'p2', text: 'Нова', status: 'active', author: 'player' },
        ]);
    });

    it('гравець видаляє свою ціль, ціль ДМа лишається навіть якщо її немає у запиті', () => {
        expect(mergePlayerGoals([dm, mine], [])).toEqual([dm]);
    });

    it('не більше 30 цілей разом', () => {
        const many = Array.from({ length: 40 }, (_, i) => ({
            id: `n${i}`,
            text: 'x',
            status: 'active' as const,
        }));

        expect(mergePlayerGoals([dm], many)).toHaveLength(30);
    });
});

describe('goal ids are unique', () => {
    it('гравець: повторні id лишаються один раз', () => {
        const out = mergePlayerGoals(
            [],
            [
                { id: 'p1', text: 'Перша', status: 'active' },
                { id: 'p1', text: 'Дубль', status: 'done' },
            ]
        );

        expect(out).toEqual([
            { id: 'p1', text: 'Перша', status: 'active', author: 'player' },
        ]);
    });

    it('ДМ: повторні id лишаються один раз', () => {
        const out = mergeDmGoals(
            [],
            [
                { id: 'd1', text: 'Перша', status: 'active' },
                { id: 'd1', text: 'Дубль', status: 'active' },
            ]
        );

        expect(out.map((g) => g.text)).toEqual(['Перша']);
    });
});

describe('goal title and kind', () => {
    it('DM and player merges keep title and kind', () => {
        const titled = {
            id: 't1',
            title: 'Корона по праву',
            kind: 'main' as const,
            text: 'Довести, що можеш правити',
            status: 'active' as const,
        };

        expect(mergeDmGoals([], [titled])).toEqual([
            { ...titled, author: 'dm' },
        ]);
        expect(mergePlayerGoals([], [titled])).toEqual([
            { ...titled, author: 'player' },
        ]);
        expect(parseGoals([{ ...titled, author: 'dm' }])).toEqual([
            { ...titled, author: 'dm' },
        ]);
    });
});

describe('goal permissions', () => {
    const own: CharacterGoal = { ...dm, id: 'p1', author: 'player' };

    const player = { isDM: false, isOwner: true };

    const dmViewer = { isDM: true, isOwner: false };

    const stranger = { isDM: false, isOwner: false };

    it('lets the DM edit any goal and the owner only their own', () => {
        expect(canEditGoal(dmViewer, dm)).toBe(true);
        expect(canEditGoal(player, own)).toBe(true);
        expect(canEditGoal(player, dm)).toBe(false);
        expect(canEditGoal(stranger, own)).toBe(false);
    });

    it('lets DM and owner add goals, DM alone cycle status', () => {
        expect(canAddGoal(player)).toBe(true);
        expect(canAddGoal(stranger)).toBe(false);
        expect(canCycleGoalStatus(dmViewer)).toBe(true);
        expect(canCycleGoalStatus(player)).toBe(false);
    });

    it('cycles status and sorts active first', () => {
        expect(nextGoalStatus('active')).toBe('done');
        expect(nextGoalStatus('done')).toBe('failed');
        expect(nextGoalStatus('failed')).toBe('active');

        const sorted = sortGoalsByStatus([
            { ...dm, id: 'a', status: 'failed' },
            { ...dm, id: 'b', status: 'active' },
        ]);

        expect(sorted.map((g) => g.id)).toEqual(['b', 'a']);
    });
});
