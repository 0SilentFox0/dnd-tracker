// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NEW_CLASS, useClassLevelUpForm } from '../useClassLevelUpForm';

import { levelUpCharacter } from '@/lib/api/characters';
import { ApiError } from '@/lib/api/client';
import {
    makeAbility,
    makeClass,
} from '@/systems/d20/__tests__/rules/classes/class-fixtures';

const fighter = makeClass({
    features: [{ level: 2, abilities: [makeAbility('surge', 'Action Surge')] }],
    subclassLevel: 3,
    subclasses: [
        {
            id: 'champion',
            name: 'Champion',
            features: [
                { level: 3, abilities: [makeAbility('crit', 'Improved Crit')] },
            ],
        },
    ],
});

const wizard = makeClass({ id: 'wizard', name: 'Wizard' });

const classes = [fighter, wizard];

vi.mock('@/lib/api/characters', () => ({ levelUpCharacter: vi.fn() }));
vi.mock('@/systems/d20/hooks/classes', () => ({
    useClasses: () => ({ data: classes }),
}));

const updated = { id: 'h1', level: 3 };

const setup = (level = 1, over: { startNew?: boolean } = {}) => {
    const onClose = vi.fn();

    const onLeveled = vi.fn();

    const client = new QueryClient();

    const character = {
        campaignId: 'c1',
        id: 'h1',
        entries: level ? [{ classId: 'fighter', level }] : [],
    };

    const hook = renderHook(
        () =>
            useClassLevelUpForm({
                open: true,
                character,
                onClose,
                onLeveled,
                ...over,
            }),
        {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        }
    );

    return { ...hook, onClose, onLeveled };
};

type Hook = ReturnType<typeof setup>['result'];

const send = (result: Hook, withChoices = true) =>
    act(() => result.current.actions.send(withChoices));

beforeEach(() => {
    vi.mocked(levelUpCharacter)
        .mockReset()
        .mockResolvedValue(updated as never);
});

describe('useClassLevelUpForm', () => {
    it('starts on the class the hero has, a hero without one on a new class', () => {
        expect(setup().result.current.selection.choice).toBe('fighter');
        expect(setup(0).result.current.selection.choice).toBe(NEW_CLASS);
        expect(
            setup(1, { startNew: true }).result.current.selection.choice
        ).toBe(NEW_CLASS);
    });

    it('raises the class by one level and closes', async () => {
        const { result, onClose, onLeveled } = setup();

        expect(result.current.nextLevel).toBe(2);
        expect(result.current.gained.map((g) => g.name)).toEqual([
            'Action Surge',
        ]);

        await send(result);

        expect(levelUpCharacter).toHaveBeenCalledWith('c1', 'h1', {
            classId: 'fighter',
        });
        expect(onLeveled).toHaveBeenCalledWith(updated);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('sends nothing until the subclass is picked', async () => {
        const { result } = setup(2);

        expect(result.current.needsSubclass).toBe(true);
        expect(result.current.canSubmit).toBe(false);

        await send(result);
        expect(levelUpCharacter).not.toHaveBeenCalled();

        act(() => result.current.actions.pickSubclass('champion'));
        expect(result.current.gained.map((g) => g.name)).toEqual([
            'Improved Crit',
        ]);

        await send(result);
        expect(levelUpCharacter).toHaveBeenCalledWith('c1', 'h1', {
            classId: 'fighter',
            subclassId: 'champion',
        });
    });

    it('a new class starts at level one and offers only classes the hero lacks', async () => {
        const { result } = setup(1, { startNew: true });

        expect(result.current.available.map((a) => a.cls.id)).toEqual([
            'wizard',
        ]);
        expect(result.current.canSubmit).toBe(false);

        act(() => result.current.actions.pickNewClass('wizard'));
        expect(result.current.nextLevel).toBe(1);
        expect(result.current.multiclass).toBe(true);

        await send(result);
        expect(levelUpCharacter).toHaveBeenCalledWith('c1', 'h1', {
            classId: 'wizard',
        });
    });

    it('sends the picks only when asked to and only when there are any', async () => {
        const picks = { style: ['defense'] };

        const { result } = setup();

        act(() => result.current.actions.setPicks({ style: [] }));
        await send(result);
        act(() => result.current.actions.setPicks(picks));
        await send(result, false);
        await send(result);

        expect(
            vi.mocked(levelUpCharacter).mock.calls.map(([, , body]) => body)
        ).toEqual([
            { classId: 'fighter' },
            { classId: 'fighter' },
            { classId: 'fighter', choices: picks },
        ]);
    });

    it('another class drops the subclass and the picks', () => {
        const { result } = setup(2);

        act(() => {
            result.current.actions.pickSubclass('champion');
            result.current.actions.setPicks({ style: ['defense'] });
        });
        act(() => result.current.actions.pickClass(NEW_CLASS));

        expect(result.current.selection).toMatchObject({
            choice: NEW_CLASS,
            subclassId: '',
            picks: {},
        });
    });

    it('a refused request keeps the window and the picks, another class clears the error', async () => {
        vi.mocked(levelUpCharacter).mockRejectedValue(
            new ApiError('The hero is in a battle', 409, '/level-up')
        );

        const { result, onClose, onLeveled } = setup();

        act(() => result.current.actions.setPicks({ style: ['defense'] }));
        await send(result);

        expect(result.current.error).toBe('The hero is in a battle');
        expect(result.current.selection.picks).toEqual({ style: ['defense'] });
        expect(onClose).not.toHaveBeenCalled();
        expect(onLeveled).not.toHaveBeenCalled();

        act(() => result.current.actions.pickClass(NEW_CLASS));
        expect(result.current.error).toBeNull();
    });

    it('a second click while the first is on its way sends nothing', async () => {
        let answer: (v: never) => void = () => undefined;

        vi.mocked(levelUpCharacter).mockReturnValue(
            new Promise((resolve) => {
                answer = resolve;
            })
        );

        const { result, onClose } = setup();

        act(() => void result.current.actions.send(true));
        await waitFor(() => expect(result.current.canSubmit).toBe(false));
        await send(result);
        expect(levelUpCharacter).toHaveBeenCalledTimes(1);

        await act(async () => answer(updated as never));
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });
});
