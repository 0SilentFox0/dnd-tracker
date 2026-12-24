import type { MazeMarkSymbol } from '@/types/battle-grid';

export const RUNE = 'M0,-30 L26,15 L-26,15 Z M0,30 L-26,-15 L26,-15 Z';

const ARROW = 'M0,-20 L15,0 L5,0 L5,18 L-5,18 L-5,0 L-15,0 Z';

const STAR =
    'M0,-20 L5.9,-8.1 L19,-6.2 L9.5,3.1 L11.8,16.2 L0,10 L-11.8,16.2 L-9.5,3.1 L-19,-6.2 L-5.9,-8.1 Z';

const SKULL =
    'M-15,2 A15,15 0 1,1 15,2 V8 H8 V16 H-8 V8 H-15 Z M-7,-4 a4,4 0 1,0 0.1,0 Z M7,-4 a4,4 0 1,0 0.1,0 Z';

const CROSS = 'M-14,-14 L14,14 M14,-14 L-14,14';

export const GLYPHS: Record<
    MazeMarkSymbol,
    { d: string; turn?: number; stroke?: boolean }
> = {
    'arrow-n': { d: ARROW, turn: 0 },
    'arrow-e': { d: ARROW, turn: 90 },
    'arrow-s': { d: ARROW, turn: 180 },
    'arrow-w': { d: ARROW, turn: 270 },
    cross: { d: CROSS, stroke: true },
    skull: { d: SKULL },
    star: { d: STAR },
};

export const ARCH_STONE =
    'M-38,40 V-10 A38,38 0 0 1 38,-10 V40 H24 V-10 A24,24 0 0 0 -24,-10 V40 Z';

export const ARCH_OPENING = 'M-24,40 V-10 A24,24 0 0 1 24,-10 V40 Z';

export const ARCH_JOINTS =
    'M-38,-10 L-24,-10 M-33,-24 L-21,-17 M-20,-35 L-13,-22 M0,-48 V-34 M20,-35 L13,-22 M33,-24 L21,-17 M38,-10 L24,-10 M-38,14 H-24 M38,14 H24';

export const ARCH_RUNES = [
    'M-31,-4 v8 M-34,0 h6',
    'M31,-4 v8 M28,0 h6',
    'M-31,24 l6,6 M-31,30 l6,-6',
    'M31,24 l6,6 M31,30 l6,-6',
];

export const RING_RUNES = Array.from({ length: 8 }, (_, i) => i * 45);

export const SWIRL =
    'M0,6 m-4,0 a4,4 0 1,1 8,0 a8,8 0 1,1 -16,0 a12,12 0 1,1 24,0 a16,16 0 1,1 -32,0';
