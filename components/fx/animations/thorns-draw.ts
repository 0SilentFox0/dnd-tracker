import { sinkingBadge } from '@/components/fx/runtime/badge';
import { clamp01, easeOutCubic } from '@/components/fx/runtime/easing';
import { type FxPoint } from '@/components/fx/runtime/geometry';
import { polyline, thornPath } from '@/components/fx/runtime/shapes';
import { sprite } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

export const ERUPT_MS = ARCHETYPE_FX.thorns.impactMs;

export const PULSES = [ERUPT_MS + 250, ERUPT_MS + 800, ERUPT_MS + 1350];

export const WITHER_MS = 2150;

const BADGE = {
    top: '#4a0e22',
    bottom: '#1a0610',
    rim: '#d0305a',
    ink: '#ffd8e0',
};

export interface Thorn {
    x: number;
    y: number;
    len: number;
    width: number;
    lean: number;
    bend: number;
    born: number;
}

/** The veins of pain lit crimson by a pulse. */
function painVeins(
    g: CanvasRenderingContext2D,
    veins: FxPoint[][],
    beat: number,
    wither: number
) {
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';

    for (const v of veins) {
        g.globalAlpha = beat * 0.8 * (1 - wither);
        g.strokeStyle = '#c0104a';
        g.lineWidth = 2.2;
        polyline(g, v);
        g.strokeStyle = '#ff7a9a';
        g.lineWidth = 0.8;
        polyline(g, v);
    }
}

/** The bramble the thorns grow from, snaking along under the foe. */
function bramble(g: CanvasRenderingContext2D, spikes: Thorn[], vine: number) {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = vine;
    g.lineCap = 'round';

    for (const [color, width] of [
        ['#3a0a1a', 6],
        ['#0a0306', 4],
    ] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        spikes.forEach((sp, n) => {
            const y = sp.y - 2 + (n % 2 ? 3 : -3);

            if (n === 0) g.moveTo(sp.x, y);
            else
                g.quadraticCurveTo(
                    (sp.x + spikes[n - 1].x) / 2,
                    y + (n % 2 ? 6 : -6),
                    sp.x,
                    y
                );
        });
        g.stroke();
    }
}

/** One thorn stabbing up (overshooting, then settling), its edge lit by the pulse. */
function spike(
    g: CanvasRenderingContext2D,
    sp: Thorn,
    t: number,
    look: { fill: CanvasGradient; beat: number; wither: number }
) {
    const k = clamp01((t - sp.born) / 160);

    if (k <= 0) return;

    const grow = (k < 1 ? easeOutCubic(k) * 1.15 : 1) * (1 - look.wither * 0.9);

    g.save();
    g.translate(sp.x, sp.y);
    g.rotate(sp.lean);
    g.scale(1, (grow * sp.len) / 40);
    g.globalAlpha = 1 - look.wither;
    g.globalCompositeOperation = 'source-over';
    thornPath(g, 40, sp.width, sp.bend);
    g.fillStyle = look.fill;
    g.fill();
    g.strokeStyle = `rgba(210,30,75,${0.2 + look.beat * 0.75})`;
    g.lineWidth = 1;
    g.stroke();
    g.restore();
}

export interface Thicket {
    target: FxPoint;
    w: number;
    h: number;
    spikes: Thorn[];
    veins: FxPoint[][];
    fill: CanvasGradient;
    throb: HTMLCanvasElement;
    label: string;
}

export function drawThicket(
    g: CanvasRenderingContext2D,
    { target, w, h, spikes, veins, fill, throb, label }: Thicket,
    t: number
) {
    const wither = clamp01((t - WITHER_MS + ERUPT_MS) / 400);

    // Each pain pulse lights the veins and the thorns' edges crimson.
    const beat = Math.max(
        0,
        ...PULSES.map((p) => Math.exp(-(((t + ERUPT_MS - p) / 110) ** 2)))
    );

    sprite(
        g,
        throb,
        target.x,
        target.y,
        (w * 2.4) / 64,
        (h * 2.6) / 64,
        beat * 0.6
    );

    if (beat > 0.05) painVeins(g, veins, beat, wither);

    const vine = clamp01(t / 180) * (1 - wither);

    if (vine > 0) bramble(g, spikes, vine);

    for (const sp of spikes) spike(g, sp, t, { fill, beat, wither });

    sinkingBadge(
        g,
        target.x + w * 0.35,
        target.y - h - 10,
        clamp01((t - 900) / 1300),
        label,
        BADGE
    );
    g.globalAlpha = 1;
}
