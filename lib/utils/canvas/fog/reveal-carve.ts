import { smoothUnit } from '@/lib/utils/common/geometry/easing';
import type { RevealShape } from '@/types/campaign/world';

const SOFT_EDGE = 0.25;

export const CLOUD_CORE_RADIUS = 0.64;

export type At = (x: number, y: number) => [number, number];

export type CarveShape = (
    ctx: CanvasRenderingContext2D,
    shape: RevealShape,
    radius: number,
    at: At,
    alpha: number
) => void;

function traceShape(
    ctx: CanvasRenderingContext2D,
    shape: RevealShape,
    radius: number,
    at: At
): [number, number] {
    ctx.beginPath();

    if (shape.t === 'p') {
        const [x, y] = at(shape.x, shape.y);

        ctx.arc(x, y, radius, 0, Math.PI * 2);

        return [x, y];
    }

    const [x1, y1] = at(shape.x1, shape.y1);

    const [x2, y2] = at(shape.x2, shape.y2);

    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);

    return [x1, y1];
}

export const carve: CarveShape = (ctx, shape, r, at, alpha) => {
    ctx.globalAlpha = alpha;

    const [cx, cy] = traceShape(ctx, shape, r, at);

    if (shape.t === 'p') {
        const grad = ctx.createRadialGradient(
            cx,
            cy,
            r * (1 - SOFT_EDGE),
            cx,
            cy,
            r
        );

        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fill();

        return;
    }

    ctx.lineCap = 'round';
    ctx.lineWidth = 2 * r;
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.shadowColor = 'rgba(0,0,0,1)';
    ctx.shadowBlur = r * SOFT_EDGE;
    ctx.stroke();
    ctx.shadowBlur = 0;
};

export const carveCloudCore: CarveShape = (ctx, shape, radius, at, alpha) => {
    const core = radius * CLOUD_CORE_RADIUS;

    ctx.globalAlpha = alpha;
    traceShape(ctx, shape, core, at);

    if (shape.t === 'p') {
        ctx.fillStyle = '#000';
        ctx.fill();

        return;
    }

    ctx.lineCap = 'round';
    ctx.lineWidth = core * 2;
    ctx.strokeStyle = '#000';
    ctx.stroke();
};

// Shapes before `fresh` are fully revealed; newer ones ease in with `progress`.
export function drawReveal(
    target: CanvasRenderingContext2D,
    params: {
        shapes: RevealShape[];
        fresh: number;
        progress: number;
        smooth: boolean;
        radius: number;
        at: At;
    },
    drawShape: CarveShape
) {
    const { shapes, fresh, progress, smooth, radius, at } = params;

    if (radius <= 0) return;

    const easing = smooth ? smoothUnit(progress) : progress;

    shapes.forEach((shape, i) =>
        drawShape(target, shape, radius, at, i < fresh ? 1 : easing)
    );
    target.globalAlpha = 1;
}
