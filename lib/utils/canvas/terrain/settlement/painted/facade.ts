import { hash2, patMatrix } from '@/lib/utils/canvas/terrain/settlement/style';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Pt, SBuilding } from '@/types/maps/terrain';

export type FacadeKind = 'plaster' | 'plaster-ochre' | 'timber' | 'stone' | 'brick';

export const FACADE_KINDS: readonly FacadeKind[] = ['plaster', 'plaster-ochre', 'timber', 'stone', 'brick'];

const TILE = 64;

/** One tile covers this many su of wall. */
const TILE_SU = 16;

const BASE: Record<FacadeKind, string> = {
    plaster: '#e4d6b2',
    'plaster-ochre': '#d8b46a',
    timber: '#e9dcb9',
    stone: '#aaa290',
    brick: '#a65a42',
};

export function facadeFor(b: SBuilding): FacadeKind {
    if (b.kind === 'church' || b.kind === 'cathedral' || b.kind === 'keep' || b.kind === 'dome') return 'stone';

    if (b.kind === 'hall') return 'brick';

    if (b.kind === 'barn' || b.kind === 'shed') return 'timber';

    const pick = hash2(b.id, b.x, 5);

    switch (b.rk) {
        case 'terracotta':
            return pick < 0.55 ? 'plaster-ochre' : 'plaster';
        case 'thatch':
            return pick < 0.55 ? 'timber' : 'plaster';
        case 'shingle':
        case 'moss':
            return pick < 0.7 ? 'timber' : 'plaster';
        case 'slate':
            return pick < 0.3 ? 'brick' : pick < 0.7 ? 'plaster' : 'timber';
        default:
            return 'stone';
    }
}

function paintTile(c: CanvasRenderingContext2D, kind: FacadeKind): void {
    c.fillStyle = BASE[kind];
    c.fillRect(0, 0, TILE, TILE);

    if (kind === 'stone' || kind === 'brick') {
        const rows = kind === 'stone' ? 4 : 8;

        const cols = kind === 'stone' ? 3 : 4;

        const rh = TILE / rows;

        const cw = TILE / cols;

        for (let r = 0; r < rows; r++) {
            for (let q = -1; q < cols; q++) {
                const x = q * cw + (r % 2 ? cw / 2 : 0);

                const shade = hash2(q, r, kind === 'stone' ? 1 : 2);

                c.fillStyle = shade < 0.5 ? `rgba(255,244,214,${0.04 + shade * 0.18})` : `rgba(30,20,12,${(shade - 0.5) * 0.3})`;
                c.fillRect(x + 1, r * rh + 1, cw - 2, rh - 2);
            }
        }

        c.strokeStyle = kind === 'stone' ? 'rgba(52,46,36,.55)' : 'rgba(60,40,28,.6)';
        c.lineWidth = 1.4;
        c.beginPath();

        for (let r = 0; r <= rows; r++) {
            c.moveTo(0, r * rh);
            c.lineTo(TILE, r * rh);
        }

        for (let r = 0; r < rows; r++) {
            for (let q = 0; q <= cols; q++) {
                const x = q * cw + (r % 2 ? cw / 2 : 0);

                c.moveTo(x % TILE, r * rh);
                c.lineTo(x % TILE, (r + 1) * rh);
            }
        }

        c.stroke();

        return;
    }

    const rnd = mulberry32(kind === 'plaster' ? 11 : kind === 'timber' ? 23 : 37);

    for (let i = 0; i < 90; i++) {
        c.fillStyle = rnd() < 0.5 ? 'rgba(90,64,34,.10)' : 'rgba(255,248,226,.22)';
        c.fillRect(rnd() * TILE, rnd() * TILE, 1 + rnd() * 3, 1 + rnd() * 2);
    }

    const g = c.createLinearGradient(0, 0, 0, TILE);

    g.addColorStop(0, 'rgba(255,250,230,.10)');
    g.addColorStop(1, 'rgba(80,56,30,.14)');
    c.fillStyle = g;
    c.fillRect(0, 0, TILE, TILE);
}

export function buildFacades(createCanvas: (w: number, h: number) => HTMLCanvasElement): Record<FacadeKind, HTMLCanvasElement> {
    const out = {} as Record<FacadeKind, HTMLCanvasElement>;

    for (const k of FACADE_KINDS) {
        const cv = createCanvas(TILE, TILE);

        paintTile(cv.getContext('2d') as CanvasRenderingContext2D, k);
        out[k] = cv;
    }

    return out;
}

const facadeCache = new WeakMap<object, Record<FacadeKind, HTMLCanvasElement>>();

/** Tiles are small and identical for every paint, so they are built once per canvas factory. */
export function cachedFacades(createCanvas: (w: number, h: number) => HTMLCanvasElement): Record<FacadeKind, HTMLCanvasElement> {
    let tiles = facadeCache.get(createCanvas);

    if (!tiles) {
        tiles = buildFacades(createCanvas);
        facadeCache.set(createCanvas, tiles);
    }

    return tiles;
}

export function facadePatterns(c: CanvasRenderingContext2D, tiles: Record<FacadeKind, HTMLCanvasElement>): Record<FacadeKind, CanvasPattern> {
    const out = {} as Record<FacadeKind, CanvasPattern>;

    for (const k of FACADE_KINDS) {
        const pat = c.createPattern(tiles[k], 'repeat') as CanvasPattern;

        pat?.setTransform(patMatrix(0, 0, 0, TILE_SU / TILE));
        out[k] = pat;
    }

    return out;
}

export interface Opening {
    u: number;
    v: number;
    w: number;
    h: number;
    arch?: true;
}

export interface OpeningsLayout {
    door: Opening | null;
    windows: Opening[];
    beams: boolean;
}

/** Deterministic windows and door of a wall of length `len` and height `hSu`; positions along the wall in su. */
export function openingsLayout(len: number, hSu: number, seed: number, kind: SBuilding['kind'], facade: FacadeKind = 'plaster'): OpeningsLayout {
    const rnd = mulberry32(Math.imul(seed + 1, 2654435761) >>> 0);

    const sacral = kind === 'church' || kind === 'cathedral';

    const slit = kind === 'keep';

    const winW = sacral ? 2.6 : slit ? 1.4 : 2.8;

    const winH = sacral ? Math.min(hSu * 0.62, 8) : slit ? 4 : Math.min(hSu * 0.34, 3.6);

    const step = sacral ? 9 : slit ? 11 : 10;

    const n = Math.max(0, Math.floor(len / step));

    const doorAt = kind === 'barn' || kind === 'shed' || len < 12 ? null : 0.2 + rnd() * 0.6;

    const windows: Opening[] = [];

    for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * len;

        if (doorAt !== null && Math.abs(u - doorAt * len) < 5.2) continue;

        windows.push({ u, v: hSu * (sacral ? 0.3 : 0.45), w: winW, h: winH, ...(sacral ? { arch: true as const } : {}) });
    }

    // Short walls still get a small window so a house never reads as a blank box.
    if (!windows.length && len >= 8 && kind !== 'shed') windows.push({ u: len * 0.5, v: hSu * 0.45, w: winW, h: winH });

    const doorH = Math.min(hSu * 0.72, sacral ? 9 : 6.4);

    return {
        door: doorAt === null ? null : { u: doorAt * len, v: 0, w: sacral ? 4.4 : 3.4, h: doorH, ...(sacral ? { arch: true as const } : {}) },
        windows,
        beams: facade === 'timber',
    };
}

export function drawOpenings(c: CanvasRenderingContext2D, wall: [Pt, Pt], hSu: number, seed: number, kind: SBuilding['kind'], facade: FacadeKind = 'plaster'): void {
    const [a, b] = wall;

    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);

    if (len < 4) return;

    const ux = (b[0] - a[0]) / len;

    const uy = (b[1] - a[1]) / len;

    const at = (u: number, v: number): Pt => [a[0] + ux * u, a[1] + uy * u - v];

    const quad = (u0: number, v0: number, u1: number, v1: number, arch?: boolean) => {
        const p0 = at(u0, v0);

        const p1 = at(u1, v0);

        const p2 = at(u1, v1);

        const p3 = at(u0, v1);

        c.beginPath();
        c.moveTo(p0[0], p0[1]);
        c.lineTo(p1[0], p1[1]);

        if (arch) {
            const top = at((u0 + u1) / 2, v1 + (u1 - u0) * 0.5);

            c.lineTo(p2[0], p2[1]);
            c.quadraticCurveTo(top[0], top[1], p3[0], p3[1]);
        } else {
            c.lineTo(p2[0], p2[1]);
            c.lineTo(p3[0], p3[1]);
        }

        c.closePath();
    };

    const lay = openingsLayout(len, hSu, seed, kind, facade);

    if (lay.beams) {
        c.save();
        c.strokeStyle = '#4b3422';
        c.lineWidth = 0.95;
        c.lineCap = 'round';
        c.beginPath();

        const line = (u0: number, v0: number, u1: number, v1: number) => {
            const p = at(u0, v0);

            const q = at(u1, v1);

            c.moveTo(p[0], p[1]);
            c.lineTo(q[0], q[1]);
        };

        const posts = Math.max(2, Math.round(len / 8) + 1);

        for (let i = 0; i < posts; i++) line((i / (posts - 1)) * len, 0, (i / (posts - 1)) * len, hSu);

        line(0, hSu * 0.5, len, hSu * 0.5);
        line(0, hSu * 0.98, len, hSu * 0.98);

        for (let i = 0; i < posts - 1; i++) {
            const u0 = (i / (posts - 1)) * len;

            const u1 = ((i + 1) / (posts - 1)) * len;

            if (i % 2 === 0) line(u0, hSu * 0.5, u1, hSu * 0.98);
            else line(u1, hSu * 0.5, u0, hSu * 0.98);
        }

        c.stroke();
        c.restore();
    }

    c.save();
    c.lineJoin = 'round';

    for (const w of lay.windows) {
        quad(w.u - w.w / 2, w.v, w.u + w.w / 2, w.v + w.h, w.arch);
        c.fillStyle = '#2b2a2c';
        c.fill();
        c.strokeStyle = facade === 'stone' ? '#d9d2bf' : '#f0e6c8';
        c.lineWidth = 0.7;
        c.stroke();

        if (kind !== 'keep') {
            c.fillStyle = 'rgba(250,224,150,.55)';
            quad(w.u - w.w / 2 + 0.5, w.v + w.h * 0.45, w.u + w.w / 2 - 0.5, w.v + w.h - 0.4);
            c.fill();
        }
    }

    if (lay.door) {
        const d = lay.door;

        quad(d.u - d.w / 2, 0, d.u + d.w / 2, d.h, d.arch);
        c.fillStyle = '#4a3020';
        c.fill();
        c.strokeStyle = 'rgba(20,10,4,.8)';
        c.lineWidth = 0.8;
        c.stroke();
        c.fillStyle = '#d9b15a';

        const knob = at(d.u + d.w * 0.22, d.h * 0.45);

        c.fillRect(knob[0] - 0.35, knob[1] - 0.35, 0.7, 0.7);
    }

    c.restore();
}
