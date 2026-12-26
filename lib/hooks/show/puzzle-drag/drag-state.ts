import type { PuzzleState } from '@/types/media/show';

export interface DragState {
    id: string;
    clientX: number;
    clientY: number;
    rot: number;
    scale: number;
    grabbed: boolean;
    released: boolean;
    pointerId: number;
    origin: {
        clientX: number;
        clientY: number;
        board: { x: number; y: number } | null;
    };
}

export interface Origin {
    pointerId: number;
    clientX: number;
    clientY: number;
}

export const pickUp = (
    id: string,
    piece: PuzzleState['pieces'][string],
    { pointerId, clientX, clientY }: Origin,
    scale: number
): DragState => ({
    id,
    clientX,
    clientY,
    rot: piece.rot,
    scale,
    grabbed: false,
    released: false,
    pointerId,
    origin: {
        clientX,
        clientY,
        board: piece.place === 'board' ? { x: piece.x, y: piece.y } : null,
    },
});

export const LONG_PRESS_MS = 200;

export const SCROLL_SLOP_PX = 8;
