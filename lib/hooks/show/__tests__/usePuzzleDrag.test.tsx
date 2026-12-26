// @vitest-environment happy-dom
import type { PointerEvent } from 'react';
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PuzzleControl } from '../usePuzzleControl';
import { usePuzzleDrag } from '../usePuzzleDrag';

import type { PuzzleSpec, PuzzleState } from '@/types/media/show';

const spec: PuzzleSpec = { cut: 'straight', count: 4, seed: 1, imageWidth: 400, imageHeight: 400 };

type Piece = PuzzleState['pieces'][string];

const held = (userId: string) => ({ userId, name: userId, until: Date.now() + 30_000 });

const piece = (over: Partial<Piece> = {}): Piece => ({ x: 0, y: 0, rot: 90, place: 'tray', correct: false, ...over });

const board = { getBoundingClientRect: () => ({ left: 100, top: 100, right: 300, bottom: 300, width: 200, height: 200 }) } as HTMLElement;

const send = vi.fn();

const control = { send } as unknown as PuzzleControl;

function setup(pieces: Record<string, Piece>, { isDM = false } = {}) {
    const boardRef = { current: board };

    const hook = renderHook(
        (p: Record<string, Piece>) => usePuzzleDrag({ puzzle: { solved: false, pieces: p }, spec, userId: 'me', isDM, control, boardRef }),
        { initialProps: pieces }
    );

    const start = (id: string, over: object = {}) =>
        act(async () =>
            hook.result.current.start(id, {
                pointerId: 1,
                clientX: 10,
                clientY: 10,
                pointerType: 'mouse',
                preventDefault: vi.fn(),
                ...over,
            } as unknown as PointerEvent)
        );

    return { ...hook, start, drag: () => hook.result.current.drag };
}

const windowListeners = () => {
    const live: string[] = [];

    vi.spyOn(window, 'addEventListener').mockImplementation((type) => void live.push(type));
    vi.spyOn(window, 'removeEventListener').mockImplementation((type) => {
        const i = live.indexOf(type);

        if (i !== -1) live.splice(i, 1);
    });

    return live;
};

beforeEach(() => send.mockReset().mockResolvedValue(true));

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usePuzzleDrag', () => {
    it('a picked piece knows where it was and how much the board is scaled', async () => {
        const h = setup({ a: piece({ place: 'board', x: 40, y: 60, holder: held('me') }) });

        await h.start('a');

        expect(h.drag()).toEqual({
            id: 'a',
            clientX: 10,
            clientY: 10,
            rot: 90,
            scale: 0.5,
            grabbed: true,
            released: false,
            pointerId: 1,
            origin: { clientX: 10, clientY: 10, board: { x: 40, y: 60 } },
        });
    });

    it('one piece at a time, an unknown piece is ignored', async () => {
        const h = setup({ a: piece({ holder: held('me') }), b: piece() });

        await h.start('gone');
        expect(h.drag()).toBeNull();

        await h.start('a');
        await h.start('b', { pointerId: 2 });

        expect(h.drag()?.id).toBe('a');
        expect(send).toHaveBeenCalledTimes(1);
    });

    it("another player's piece is not taken; the DM frees it instead", async () => {
        const pieces = { a: piece({ holder: held('orc') }) };

        const player = setup(pieces);

        await player.start('a');
        expect(send).not.toHaveBeenCalled();

        const dm = setup(pieces, { isDM: true });

        await dm.start('a');
        expect(send.mock.calls).toEqual([[{ action: 'puzzleRelease', pieceId: 'a' }]]);
        expect(dm.drag()).toBeNull();
    });

    it('the piece leaves the hand when the server gave it to somebody else', async () => {
        const h = setup({ a: piece({ holder: held('me') }) });

        await h.start('a');
        expect(h.drag()).not.toBeNull();

        h.rerender({ a: piece({ holder: held('orc') }) });
        expect(h.drag()).toBeNull();
    });

    it('Q and E turn the piece, and nothing turns it after the release', async () => {
        const h = setup({ a: piece({ holder: held('me') }) });

        await h.start('a');
        act(() => void fireEvent.keyDown(window, { code: 'KeyQ' }));
        expect(h.drag()?.rot).toBe(45);
        act(() => void fireEvent.keyDown(window, { code: 'KeyE' }));
        act(() => h.result.current.rotate(-135));
        expect(h.drag()?.rot).toBe(315);

        let sent: (ok: boolean) => void = () => undefined;

        send.mockReturnValueOnce(new Promise((r) => (sent = r)));
        await act(async () => void fireEvent.pointerUp(window, { pointerId: 1, clientX: 200, clientY: 200 }));
        expect(h.drag()).toMatchObject({ released: true, clientX: 200, clientY: 200 });
        act(() => h.result.current.rotate(45));
        expect(h.drag()?.rot).toBe(315);

        await act(async () => sent(true));
        expect(h.drag()).toBeNull();
        expect(send).toHaveBeenLastCalledWith({ action: 'puzzleDrop', pieceId: 'a', x: 200, y: 200, rot: 315 });
    });

    it('the listeners live as long as the piece is in the hand', async () => {
        const h = setup({ a: piece({ holder: held('me') }) });

        const live = windowListeners();

        await h.start('a');
        expect(live).toEqual(['wheel', 'touchmove', 'pointermove', 'pointerup', 'pointercancel', 'keydown']);

        act(() => h.result.current.rotate(45));
        expect(live).toHaveLength(6);

        h.unmount();
        expect(live).toEqual([]);
    });

    it('leaving during a long press forgets it', async () => {
        vi.useFakeTimers();

        const h = setup({ a: piece() });

        const live = windowListeners();

        await h.start('a', { pointerType: 'touch' });
        expect(live).toEqual(['pointermove', 'pointerup', 'pointercancel']);

        h.unmount();
        expect(live).toEqual([]);
        await act(async () => vi.advanceTimersByTime(1000));
        expect(send).not.toHaveBeenCalled();
    });

    it('a touch on the board picks at once', async () => {
        const h = setup({ a: piece({ place: 'board', holder: held('me') }) });

        await h.start('a', { pointerType: 'touch' });

        expect(h.drag()?.id).toBe('a');
    });

    it('a render with the same pieces keeps the callbacks', async () => {
        const pieces = { a: piece({ holder: held('me') }) };

        const h = setup(pieces);

        const { start, rotate } = h.result.current;

        h.rerender(pieces);
        expect(h.result.current.start).toBe(start);
        expect(h.result.current.rotate).toBe(rotate);
    });
});
