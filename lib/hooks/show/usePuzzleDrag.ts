'use client';

import {
    type PointerEvent,
    type RefObject,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';

import { type DragState, type Origin, pickUp } from './puzzle-drag/drag-state';
import { useDragListeners } from './puzzle-drag/useDragListeners';
import { useHoldKeepAlive } from './puzzle-drag/useHoldKeepAlive';
import { useTrayPress } from './puzzle-drag/useTrayPress';
import type { PuzzleControl } from './usePuzzleControl';

import { dropAction } from '@/lib/utils/puzzle/drop-action';
import { isHeldByOther } from '@/lib/utils/puzzle/hold';
import type { PuzzleSpec, PuzzleState } from '@/types/media/show';

export type { DragState };

interface Args {
    puzzle: PuzzleState;
    spec: PuzzleSpec;
    userId: string;
    isDM: boolean;
    control: PuzzleControl;
    boardRef: RefObject<HTMLElement | null>;
}

export function usePuzzleDrag({
    puzzle,
    spec,
    userId,
    isDM,
    control,
    boardRef,
}: Args) {
    const [drag, setDrag] = useState<DragState | null>(null);

    const dragRef = useRef(drag);

    useEffect(() => {
        dragRef.current = drag;
    });

    const grab = useRef<Promise<boolean>>(Promise.resolve(false));

    const begin = useCallback(
        (id: string, at: Origin) => {
            const piece = puzzle.pieces[id];

            if (dragRef.current || !piece) return;

            const width = boardRef.current?.getBoundingClientRect().width;

            setDrag(pickUp(id, piece, at, width ? width / spec.imageWidth : 1));
            grab.current = control
                .send({ action: 'puzzleGrab', pieceId: id })
                .then((ok) => {
                    setDrag((d) =>
                        !ok
                            ? null
                            : d && d.id === id
                              ? { ...d, grabbed: true }
                              : d
                    );

                    return ok;
                });
        },
        [puzzle.pieces, control, boardRef, spec.imageWidth]
    );

    const { watch, isPending } = useTrayPress();

    const start = useCallback(
        (id: string, e: PointerEvent) => {
            const piece = puzzle.pieces[id];

            if (dragRef.current || isPending() || !piece) return;

            if (isHeldByOther(piece, userId)) {
                if (isDM)
                    void control.send({ action: 'puzzleRelease', pieceId: id });

                return;
            }

            const at = {
                pointerId: e.pointerId,
                clientX: e.clientX,
                clientY: e.clientY,
            };

            if (e.pointerType === 'touch' && piece.place === 'tray') {
                watch(at, (from) => begin(id, from));

                return;
            }

            e.preventDefault();
            begin(id, at);
        },
        [puzzle.pieces, userId, isDM, control, begin, watch, isPending]
    );

    const rotate = useCallback(
        (delta: number) =>
            setDrag((d) =>
                d && !d.released
                    ? { ...d, rot: (d.rot + delta + 360) % 360 }
                    : d
            ),
        []
    );

    const move = useCallback((e: globalThis.PointerEvent) => {
        if (e.pointerId === dragRef.current?.pointerId)
            setDrag(
                (d) => d && { ...d, clientX: e.clientX, clientY: e.clientY }
            );
    }, []);

    const { imageWidth, imageHeight } = spec;

    const drop = useCallback(
        async ({ pointerId, clientX, clientY, type }: globalThis.PointerEvent) => {
            const cur = dragRef.current;

            if (!cur || pointerId !== cur.pointerId) return;

            setDrag({ ...cur, clientX, clientY, released: true });

            if (!(await grab.current)) return;

            await control.send(
                dropAction(
                    cur,
                    { clientX, clientY, cancelled: type === 'pointercancel' },
                    boardRef.current?.getBoundingClientRect(),
                    { imageWidth, imageHeight }
                )
            );
            setDrag(null);
        },
        [boardRef, control, imageWidth, imageHeight]
    );

    const active = !!drag && !drag.released;

    useDragListeners(active, move, drop, rotate);

    const heldId = active && drag.grabbed ? drag.id : null;

    useHoldKeepAlive(heldId, control);

    if (heldId && puzzle.pieces[heldId]?.holder?.userId !== userId)
        setDrag(null);

    return { drag, start, rotate };
}
