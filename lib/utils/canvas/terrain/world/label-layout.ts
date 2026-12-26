import type { TerrainLabel } from '@/types/maps/terrain';

export interface LabelPlacement {
    dx: number;
    dy: number;
    /** Size factor applied to glyphs and spacing (1, 0.85 or 0.7). */
    k: number;
    collides: boolean;
}

/** Glyph advances in scene units for the label at its own size. */
export type MeasureLabel = (label: TerrainLabel) => number[];

const KIND_RANK = { region: 0, area: 1, city: 2, sea: 3 } as const;

const SHRINK_STEPS = [1, 0.85, 0.7];

const NORMAL_SHIFTS = [0.6, -0.6, 1.2, -1.2, 1.8, -1.8];

const SIDE_SHIFTS = [0.25, -0.25, 0.5, -0.5];

const HALO_MARGIN = 0.12;

interface Box {
    cx: number;
    cy: number;
    ux: number;
    uy: number;
    hw: number;
    hh: number;
}

function overlaps(a: Box, b: Box): boolean {
    const dx = b.cx - a.cx;

    const dy = b.cy - a.cy;

    for (const [ax, ay] of [
        [a.ux, a.uy],
        [-a.uy, a.ux],
        [b.ux, b.uy],
        [-b.uy, b.ux],
    ]) {
        const ra = a.hw * Math.abs(a.ux * ax + a.uy * ay) + a.hh * Math.abs(-a.uy * ax + a.ux * ay);

        const rb = b.hw * Math.abs(b.ux * ax + b.uy * ay) + b.hh * Math.abs(-b.uy * ax + b.ux * ay);

        if (Math.abs(dx * ax + dy * ay) >= ra + rb) return false;
    }

    return true;
}

/** Scene-unit, zoom-independent collision avoidance; render-time only, never mutates labels. */
export function layoutLabels(labels: readonly TerrainLabel[], measure: MeasureLabel): LabelPlacement[] {
    const out: LabelPlacement[] = labels.map(() => ({ dx: 0, dy: 0, k: 1, collides: false }));

    const order = labels
        .map((l, i) => i)
        .sort(
            (a, b) =>
                KIND_RANK[labels[a].kind ?? 'region'] - KIND_RANK[labels[b].kind ?? 'region'] ||
                labels[b].size - labels[a].size ||
                a - b,
        );

    const placed: Box[] = [];

    for (const i of order) {
        const l = labels[i];

        const advances = measure(l);

        const natural = advances.reduce((s, w) => s + w, 0) + (l.spacing ?? 0) * l.size * Math.max(advances.length - 1, 0);

        const r = l.r ?? 0;

        const ux = Math.cos(r);

        const uy = Math.sin(r);

        const boxAt = (k: number, along: number, normal: number): Box => ({
            cx: l.x + ux * along - uy * normal,
            cy: l.y + uy * along + ux * normal,
            ux,
            uy,
            hw: (natural * k) / 2 + l.size * k * HALO_MARGIN,
            hh: (l.size * k) / 2 + l.size * k * HALO_MARGIN,
        });

        let found: { box: Box; k: number; along: number; normal: number } | null = null;

        search: for (const k of SHRINK_STEPS) {
            const h = l.size * k;

            const slots: [number, number][] = [
                [0, 0],
                ...NORMAL_SHIFTS.map((s): [number, number] => [0, s * h]),
                ...SIDE_SHIFTS.map((s): [number, number] => [s * natural * k, 0]),
            ];

            for (const [along, normal] of slots) {
                const box = boxAt(k, along, normal);

                if (!placed.some((p) => overlaps(box, p))) {
                    found = { box, k, along, normal };
                    break search;
                }
            }
        }

        if (found) {
            out[i] = {
                dx: ux * found.along - uy * found.normal,
                dy: uy * found.along + ux * found.normal,
                k: found.k,
                collides: false,
            };
            placed.push(found.box);
        } else {
            out[i] = { dx: 0, dy: 0, k: 1, collides: true };
            placed.push(boxAt(1, 0, 0));
        }
    }

    return out;
}
