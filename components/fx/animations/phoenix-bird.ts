import { dropPath, feather } from '@/components/fx/runtime/shapes';
import { glow, spritePx } from '@/components/fx/runtime/texture';

// Wing feathers fanning out from the shoulder when spread: [angle, length] in body units, the right wing.
const PLUMES: [number, number][] = [
    [-1.05, 0.85],
    [-0.75, 1.1],
    [-0.45, 1.2],
    [-0.15, 1.1],
    [0.15, 0.95],
    [0.45, 0.75],
];

function wing(
    g: CanvasRenderingContext2D,
    s: number,
    open: number,
    flap: number
) {
    g.save();
    g.rotate(flap);

    for (const [n, [angle, len]] of PLUMES.entries()) {
        g.save();
        // Folded, every feather hangs down along the body.
        g.rotate(1.3 + (angle - 1.3) * open);
        feather(
            g,
            len * s * (0.55 + open * 0.45),
            n % 2 ? '#ff8a1f' : '#ffb040',
            '#fff0a0'
        );
        g.restore();
    }

    g.restore();
}

// The firebird seen from the front, wings spread: `s` is half its body height.
export function bird(
    g: CanvasRenderingContext2D,
    s: number,
    open: number,
    flap: number,
    time: number
) {
    spritePx(g, glow('#ff6a00'), 0, 0, s * 3.4, s * 2.6, 0.55);
    g.globalCompositeOperation = 'source-over';
    g.lineCap = 'round';

    // Burning tail plumes hanging below, waving.
    for (let n = -2; n <= 2; n++) {
        const wave = Math.sin(time * 8 + n * 1.3) * s * 0.12;

        for (const [width, color] of [
            [s * 0.16, '#ff5a10'],
            [s * 0.07, '#ffd25a'],
        ] as const) {
            g.strokeStyle = color;
            g.lineWidth = width;
            g.beginPath();
            g.moveTo(0, s * 0.25);
            g.quadraticCurveTo(
                n * s * 0.12 + wave,
                s * 0.7,
                n * s * 0.3 + wave * 1.5,
                s * (1.25 - Math.abs(n) * 0.15)
            );
            g.stroke();
        }
    }

    for (const side of [-1, 1]) {
        g.save();
        g.translate(side * s * 0.1, -s * 0.12);
        g.scale(side, 1);
        wing(g, s, open, -flap);
        g.restore();
    }

    const body = g.createLinearGradient(0, s * 0.35, 0, -s * 0.5);

    body.addColorStop(0, '#ff4a00');
    body.addColorStop(0.6, '#ffa030');
    body.addColorStop(1, '#fff0a0');
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(0, 0, s * 0.15, s * 0.34, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, -s * 0.42, s * 0.12, 0, Math.PI * 2);
    g.fill();

    // A crest of flame tongues.
    for (let n = -1; n <= 1; n++) {
        g.save();
        g.translate(n * s * 0.06, -s * 0.5);
        g.rotate(n * 0.35);
        g.fillStyle = n ? '#ff8a1f' : '#ffd25a';
        dropPath(g, 0, 0, s * 0.05, 3.2 + Math.sin(time * 14 + n) * 0.6);
        g.fill();
        g.restore();
    }

    g.fillStyle = '#ffe08a';
    g.beginPath();
    g.moveTo(-s * 0.04, -s * 0.38);
    g.lineTo(0, -s * 0.26);
    g.lineTo(s * 0.04, -s * 0.38);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';

    for (const side of [-1, 1]) {
        g.beginPath();
        g.arc(side * s * 0.05, -s * 0.44, s * 0.022, 0, Math.PI * 2);
        g.fill();
    }
}
