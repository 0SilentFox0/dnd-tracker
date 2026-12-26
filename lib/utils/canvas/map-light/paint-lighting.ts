import type { LightLevel } from '@/lib/constants/battle/light';
import type { Point } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { rgba } from '@/lib/utils/canvas/map-art/paint-light';
import { clamp } from '@/lib/utils/common/clamp';
import type { MapLight } from '@/types/battle/grid';

export const AMBIENT_DARKNESS: Record<LightLevel, number> = {
    bright: 0,
    dim: 0.45,
    darkness: 0.65,
};

const GLOW_ALPHA = 0.3;

const FALLOFF_STOPS = 8;

/** Gradient stops (t, weight): quadratic falloff, weight 0 with zero slope at the radius so no rim shows. */
export const LIGHT_FALLOFF: readonly (readonly [number, number])[] = Array.from(
    { length: FALLOFF_STOPS },
    (_, i) => {
        const t = i / (FALLOFF_STOPS - 1);

        return [t, (1 - t) ** 2] as const;
    }
);

export interface LitLight {
    light: MapLight;
    center: Point;
    polygon: Point[];
}

interface PaintArgs {
    ctx: CanvasRenderingContext2D;
    width: number;
    height: number;
    /** Canvas pixels per scene unit. */
    k: number;
    unitsPerCell: number;
    level: LightLevel;
    lit: readonly LitLight[];
    /** Flicker phase in [-1, 1]; 0 paints the steady state. */
    phase?: number;
}

function carve(ctx: CanvasRenderingContext2D, polygon: Point[], k: number) {
    ctx.beginPath();
    polygon.forEach((p, i) =>
        i ? ctx.lineTo(p.x * k, p.y * k) : ctx.moveTo(p.x * k, p.y * k)
    );
    ctx.closePath();
}

function lightGradient(
    ctx: CanvasRenderingContext2D,
    { light, center }: LitLight,
    k: number,
    unitsPerCell: number,
    colorAt: (weight: number) => string
) {
    const cx = center.x * k;

    const cy = center.y * k;

    const r = light.radius * unitsPerCell * k;

    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);

    for (const [t, weight] of LIGHT_FALLOFF) g.addColorStop(t, colorAt(weight));

    return { g, x: cx - r, y: cy - r, size: 2 * r };
}

/** Darkness veil with light-shaped holes (walls clip each hole) and a coloured glow on top. */
export function paintLighting({
    ctx,
    width,
    height,
    k,
    unitsPerCell,
    level,
    lit,
    phase = 0,
}: PaintArgs): void {
    ctx.clearRect(0, 0, width, height);

    const alpha = AMBIENT_DARKNESS[level];

    if (alpha <= 0) return;

    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, 0, width, height);

    const strength = ({ light }: LitLight) =>
        clamp(light.intensity * (1 + light.flicker * 0.25 * phase), 0, 1);

    const drawAll = (
        mode: GlobalCompositeOperation,
        colorAt: (l: LitLight) => (weight: number) => string
    ) => {
        ctx.save();
        ctx.globalCompositeOperation = mode;

        for (const l of lit) {
            const { g, x, y, size } = lightGradient(ctx, l, k, unitsPerCell, colorAt(l));

            ctx.save();
            carve(ctx, l.polygon, k);
            ctx.clip();
            ctx.fillStyle = g;
            ctx.fillRect(x, y, size, size);
            ctx.restore();
        }

        ctx.restore();
    };

    drawAll('destination-out', (l) => (w) => `rgba(0,0,0,${strength(l) * w})`);
    drawAll('lighter', (l) => (w) => rgba(l.light.color, GLOW_ALPHA * strength(l) * w));
}
