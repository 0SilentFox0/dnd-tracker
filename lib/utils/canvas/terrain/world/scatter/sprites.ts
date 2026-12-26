import { applyDesertTint } from './tint';

import { mulberry32 } from '@/lib/utils/common/rng';
import type { AutoStampKind } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import type { TerrainStyle } from '@/types/maps/terrain';

export const SPRITE_SS = 4;

export const SPRITE_PROTO_SIZE: Record<AutoStampKind, { w: number; h: number }> = {
    tree: { w: 26, h: 28 },
    pine: { w: 22, h: 32 },
    mount: { w: 70, h: 56 },
    'mount-desert': { w: 70, h: 56 },
};

const INK_PROTO_SIZE: Partial<Record<AutoStampKind, { w: number; h: number }>> = {
    tree: { w: 24, h: 28 },
    pine: { w: 20, h: 30 },
};

export const spriteProtoSize = (style: TerrainStyle, kind: AutoStampKind) =>
    (style === 'ink' && INK_PROTO_SIZE[kind]) || SPRITE_PROTO_SIZE[kind];

const SPRITE = 'auto:';

export const autoStampName = (kind: AutoStampKind, v: number) => `${SPRITE}${kind}:${v}`;

/** Drawn by `makeWorldSprites`, unlike the pictures of the catalog. */
export const isWorldSprite = (name: string) => name.startsWith(SPRITE);

const VARIANTS = 8;

const INK = '#45301a';

const PAPER = '#e8d9b5';

const TAU = 7;

type Ctx = CanvasRenderingContext2D;

type Rng = () => number;

type CreateCanvas = (w: number, h: number) => HTMLCanvasElement;

type Painter = (x: Ctx, r: Rng) => void;

const KIND_INDEX = { tree: 0, pine: 1, mount: 2 } as const;

function treeColor(x: Ctx, r: Rng): void {
    x.fillStyle = 'rgba(20,30,10,.35)';
    x.beginPath();
    x.ellipse(15, 23, 9, 4, 0, 0, TAU);
    x.fill();

    const blobs = [
        [9, 13, 6.5],
        [17, 13, 6.5],
        [13, 8, 7],
    ].map(([a, b, s]) => [a + (r() - 0.5) * 2, b + (r() - 0.5) * 2, s * (0.85 + r() * 0.3)]);

    const hue = 85 + r() * 30;

    const l = 17 + r() * 7;

    const fillBlob = (a: number, b: number, s: number) => {
        const g = x.createRadialGradient(a - 2, b - 3, 1, a, b, s);

        g.addColorStop(0, `hsl(${hue},32%,${l + 16}%)`);
        g.addColorStop(1, `hsl(${hue + 10},38%,${l}%)`);
        x.fillStyle = g;
    };

    blobs.forEach(([a, b, s]) => {
        fillBlob(a, b, s);
        x.strokeStyle = 'rgba(15,25,10,.8)';
        x.lineWidth = 1;
        x.beginPath();
        x.arc(a, b, s, 0, TAU);
        x.fill();
        x.stroke();
    });

    blobs.forEach(([a, b, s]) => {
        fillBlob(a, b, s);
        x.beginPath();
        x.arc(a, b, s - 1, 0, TAU);
        x.fill();
    });
}

function treeInk(x: Ctx, r: Rng): void {
    x.strokeStyle = INK;
    x.fillStyle = PAPER;
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(12, 26);
    x.lineTo(12, 16);
    x.stroke();
    x.beginPath();

    const cx = 12;

    const cy = 11;

    const R = 7 + r() * 1.5;

    for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * Math.PI * 2;

        const rr = R * (0.85 + r() * 0.25);

        x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.9);
    }

    x.closePath();
    x.fill();
    x.stroke();
    x.beginPath();
    x.moveTo(cx + 2, cy + 1);
    x.lineTo(cx + 5, cy + 4);
    x.moveTo(cx + 4, cy - 2);
    x.lineTo(cx + 6, cy + 1);
    x.stroke();
}

function pineColor(x: Ctx, r: Rng): void {
    x.fillStyle = 'rgba(20,30,20,.35)';
    x.beginPath();
    x.ellipse(13, 28, 7, 3, 0, 0, TAU);
    x.fill();

    for (let k = 0; k < 3; k++) {
        const y = 8 + k * 6;

        const w = 5 + k * 2.6;

        x.fillStyle = `hsl(${150 + r() * 15},35%,${18 + k * 3}%)`;
        x.strokeStyle = '#0e1d16';
        x.beginPath();
        x.moveTo(11, y - 6);
        x.lineTo(11 + w, y + 5);
        x.lineTo(11 - w, y + 5);
        x.closePath();
        x.fill();
        x.stroke();
        x.fillStyle = 'rgba(240,248,255,.85)';
        x.beginPath();
        x.moveTo(11, y - 6);
        x.lineTo(11 + w * 0.45, y - 0.5);
        x.lineTo(11 - w * 0.3, y);
        x.closePath();
        x.fill();
    }
}

function pineInk(x: Ctx): void {
    x.strokeStyle = INK;
    x.fillStyle = PAPER;
    x.lineWidth = 1.1;
    x.beginPath();
    x.moveTo(10, 2);
    x.lineTo(17, 24);
    x.lineTo(3, 24);
    x.closePath();
    x.fill();
    x.stroke();
    x.beginPath();
    x.moveTo(10, 24);
    x.lineTo(10, 29);
    x.stroke();
}

const MW = 70;

const MH = 56;

type Pt = [number, number];

function path(x: Ctx, pts: Pt[]): void {
    pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
}

function mountColor(x: Ctx, r: Rng): void {
    const px = 30 + r() * 12;

    const py = 5 + r() * 6;

    const vx = px + (r() - 0.5) * 10;

    const L: Pt = [4, MH - 6];

    const R: Pt = [MW - 4, MH - 6];

    x.fillStyle = 'rgba(30,25,15,.35)';
    x.beginPath();
    x.ellipse(MW / 2 + 5, MH - 6, MW / 2 - 2, 6, 0, 0, TAU);
    x.fill();

    const ls: Pt[] = [L, [L[0] + 12, MH - 20 - r() * 8], [px - 8, py + 12], [px, py]];

    const rs: Pt[] = [[px, py], [px + 9, py + 14], [R[0] - 10, MH - 22 - r() * 6], R];

    x.beginPath();
    path(x, ls);
    x.lineTo(vx, MH - 6);
    x.closePath();

    const g = x.createLinearGradient(0, py, 0, MH);

    g.addColorStop(0, '#d6c9a8');
    g.addColorStop(1, '#9c8b66');
    x.fillStyle = g;
    x.fill();
    x.beginPath();
    x.moveTo(px, py);
    path(x, rs);
    x.lineTo(vx, MH - 6);
    x.closePath();

    const g2 = x.createLinearGradient(0, py, 0, MH);

    g2.addColorStop(0, '#8a7a5e');
    g2.addColorStop(1, '#5b4d38');
    x.fillStyle = g2;
    x.fill();
    x.fillStyle = 'rgba(250,250,255,.9)';
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px - 7, py + 9);
    x.lineTo(px - 2, py + 7);
    x.lineTo(px + 2, py + 11);
    x.lineTo(px + 7, py + 10);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(50,38,25,.6)';
    x.lineWidth = 1;

    for (let k = 0; k < 3; k++) {
        x.beginPath();

        const sx = px + (r() - 0.2) * 8;

        x.moveTo(sx, py + 12 + k * 6);
        x.lineTo(sx + 6 + r() * 6, MH - 10 - r() * 8);
        x.stroke();
    }

    x.strokeStyle = '#3a2e20';
    x.lineWidth = 1.6;
    x.beginPath();
    path(x, [...ls, ...rs.slice(1)]);
    x.stroke();
}

function mountInk(x: Ctx, r: Rng): void {
    const px = 30 + r() * 12;

    const py = 6 + r() * 6;

    const pts: Pt[] = [
        [4, MH - 6],
        [16, MH - 22 - r() * 6],
        [px - 7, py + 10],
        [px, py],
        [px + 9, py + 13],
        [MW - 14, MH - 24],
        [MW - 4, MH - 6],
    ];

    x.fillStyle = PAPER;
    x.beginPath();
    path(x, pts);
    x.closePath();
    x.fill();
    x.strokeStyle = INK;
    x.lineWidth = 1;
    x.save();
    x.clip();

    for (let k = -10; k < 40; k += 3.2) {
        x.beginPath();
        x.moveTo(px + 2 + k * 0.2, py + k);
        x.lineTo(px + 30, py + k + 14);
        x.stroke();
    }

    x.restore();
    x.fillStyle = PAPER;
    x.beginPath();
    x.moveTo(4, MH - 6);
    x.lineTo(px, py);
    x.lineTo(px - 2 + r() * 4, MH - 6);
    x.closePath();
    x.fill();
    x.lineWidth = 1.6;
    x.beginPath();
    path(x, pts);
    x.stroke();
}

const PAINTERS: Record<TerrainStyle, Record<keyof typeof KIND_INDEX, Painter>> = {
    color: { tree: treeColor, pine: pineColor, mount: mountColor },
    ink: { tree: treeInk, pine: pineInk, mount: mountInk },
};

const defaultCreate: CreateCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

export function makeWorldSprites(
    style: TerrainStyle,
    seed: number,
    createCanvas: CreateCanvas = defaultCreate,
): Map<string, HTMLCanvasElement> {
    const out = new Map<string, HTMLCanvasElement>();

    (Object.keys(KIND_INDEX) as (keyof typeof KIND_INDEX)[]).forEach((kind) => {
        const { w, h } = spriteProtoSize(style, kind);

        for (let v = 0; v < VARIANTS; v++) {
            const canvas = createCanvas(w * SPRITE_SS, h * SPRITE_SS);

            const ctx = canvas.getContext('2d');

            if (!ctx) continue;

            ctx.scale(SPRITE_SS, SPRITE_SS);
            PAINTERS[style][kind](ctx, mulberry32(seed ^ (KIND_INDEX[kind] * 7919) ^ v));
            out.set(autoStampName(kind, v), canvas);

            if (kind === 'mount' && style === 'color') {
                const tinted = createCanvas(canvas.width, canvas.height);

                const tctx = tinted.getContext('2d');

                if (!tctx) continue;

                tctx.drawImage(canvas, 0, 0);

                const img = tctx.getImageData(0, 0, tinted.width, tinted.height);

                applyDesertTint(img.data);
                tctx.putImageData(img, 0, 0);
                out.set(autoStampName('mount-desert', v), tinted);
            }
        }
    });

    return out;
}
