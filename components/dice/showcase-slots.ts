import type { DieSides } from '@/types/battle-actions';

export interface Slot {
    sides: DieSides;
    tens?: boolean;
    x: number;
    y: number;
    z: number;
    scale: number;
    outer?: boolean;
    value: number;
    phase: number;
}

export const ROLL_MS = 1100;

export const FOV = 30;

export const SLOTS: Slot[] = [
    {
        sides: 4,
        x: -7.05,
        y: 3.45,
        z: -0.8,
        scale: 1.2,
        outer: true,
        value: 4,
        phase: 0.4,
    },
    { sides: 6, x: -5.3, y: 3.0, z: -0.3, scale: 0.95, value: 6, phase: 2.1 },
    { sides: 8, x: -3.55, y: 2.3, z: 0.3, scale: 1.05, value: 8, phase: 4.0 },
    { sides: 20, x: 0, y: 2.74, z: 0, scale: 2.3, value: 20, phase: 1.3 },
    { sides: 10, x: 3.55, y: 2.3, z: 0.3, scale: 1.05, value: 10, phase: 5.2 },
    {
        sides: 10,
        tens: true,
        x: 5.3,
        y: 3.0,
        z: -0.3,
        scale: 1.0,
        value: 7,
        phase: 3.3,
    },
    {
        sides: 12,
        x: 7.05,
        y: 3.45,
        z: -0.8,
        scale: 1.05,
        outer: true,
        value: 12,
        phase: 0.9,
    },
];

export const cellFor = (sides: DieSides) => (sides === 20 ? 192 : 128);

export const smooth = (t: number) => t * t * (3 - 2 * t);
