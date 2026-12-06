// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useWorldEditorCards } from '../useWorldEditorCards';

const confirmFn = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useConfirm: () => confirmFn,
}));

const enemy = { id: 'e1', mapId: 'm', name: 'Ogre', x: 0.1, y: 0.2 };

const setup = () => {
    const remove = vi.fn().mockResolvedValue(true);

    const setEnemy = vi.fn();

    const { result } = renderHook(
        () =>
            useWorldEditorCards({
                data: {
                    markers: [],
                    eyes: { asHeroId: null },
                    detail: { data: { enemies: [enemy] } },
                    enemyEditor: { update: { mutateOk: vi.fn() }, remove: { mutateOk: remove } },
                } as never,
                tools: { drawing: { tool: 'select' } } as never,
                selection: {
                    marker: { id: null },
                    enemy: { id: 'e1', set: setEnemy },
                } as never,
                details: { open: false },
            }),
        { wrapper: ({ children }: { children: ReactNode }) => <>{children}</> }
    );

    return { result, remove, setEnemy };
};

describe('enemy deletion', () => {
    it('asks first and does nothing when cancelled', async () => {
        confirmFn.mockResolvedValue(false);

        const { result, remove, setEnemy } = setup();

        await act(() => result.current.enemy.card!.actions.onDelete());

        expect(confirmFn).toHaveBeenCalledOnce();
        expect(remove).not.toHaveBeenCalled();
        expect(setEnemy).not.toHaveBeenCalled();
    });

    it('deletes once after confirmation', async () => {
        confirmFn.mockResolvedValue(true);

        const { result, remove, setEnemy } = setup();

        await act(() => result.current.enemy.card!.actions.onDelete());

        expect(remove).toHaveBeenCalledOnce();
        expect(remove).toHaveBeenCalledWith('e1');
        expect(setEnemy).toHaveBeenCalledWith(null);
    });
});
