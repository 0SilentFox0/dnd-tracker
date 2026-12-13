import type { PaintEnv } from './assets';

const TINT_ALPHA = 0.35;

export function rgba(color: string, alpha: number): string {
    const m = /^#([0-9a-f]{6})$/i.exec(color);

    if (!m) return `rgba(255,255,255,${alpha})`;

    const n = parseInt(m[1], 16);

    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function paintLight(
    env: PaintEnv,
    area: { x: number; y: number; width: number; height: number }
): void {
    const { ctx, scene } = env;

    const { tint } = scene.ambient;

    if (tint.toLowerCase() === '#000000') return;

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = TINT_ALPHA;
    ctx.fillStyle = tint;
    ctx.fillRect(area.x, area.y, area.width, area.height);
    ctx.restore();
}
