import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

import { mulberry32 } from '@/lib/utils/common/rng';
import { fbm } from '@/lib/utils/dice-style/surface';

export function stoneTextures() {
    const size = 256;

    const albedo = document.createElement('canvas');

    const height = document.createElement('canvas');

    albedo.width = albedo.height = height.width = height.height = size;

    const a = albedo.getContext('2d');

    const h = height.getContext('2d');

    if (!a || !h) throw new Error('2d context unavailable');

    const img = a.createImageData(size, size);

    const bump = h.createImageData(size, size);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n = fbm((x / size) * 9, (y / size) * 9, 7, 5);

            const fine = fbm((x / size) * 40, (y / size) * 40, 19, 3);

            const v = 0.55 * n + 0.45 * fine;

            const i = (y * size + x) * 4;

            img.data[i] = 30 + v * 42;
            img.data[i + 1] = 28 + v * 37;
            img.data[i + 2] = 25 + v * 31;
            img.data[i + 3] = 255;
            bump.data[i] = bump.data[i + 1] = bump.data[i + 2] = v * 255;
            bump.data[i + 3] = 255;
        }
    }

    a.putImageData(img, 0, 0);
    h.putImageData(bump, 0, 0);

    const c = size / 2;

    for (const [ctx, groove, glint] of [
        [a, 'rgba(8,5,3,0.75)', 'rgba(232,186,92,0.45)'],
        [h, '#000000', '#c0c0c0'],
    ] as const) {
        const ring = (r: number, w: number, color: string) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.arc(c, c, r, 0, Math.PI * 2);
            ctx.stroke();
        };

        ring(c * 0.93, 3, groove);
        ring(c * 0.62, 2.5, groove);
        ring(c * 0.6, 1, glint);
        ring(c * 0.34, 2.5, groove);
        ring(c * 0.32, 1, glint);

        ctx.strokeStyle = groove;
        ctx.lineWidth = 2;

        for (let i = 0; i < 24; i++) {
            const t = (i / 24) * Math.PI * 2;

            ctx.beginPath();
            ctx.moveTo(c + Math.cos(t) * c * 0.64, c + Math.sin(t) * c * 0.64);
            ctx.lineTo(c + Math.cos(t) * c * 0.78, c + Math.sin(t) * c * 0.78);
            ctx.stroke();
        }

        for (let i = 0; i < 6; i++) {
            const t = (i / 6) * Math.PI * 2;

            ctx.beginPath();
            ctx.moveTo(c + Math.cos(t) * c * 0.34, c + Math.sin(t) * c * 0.34);
            ctx.lineTo(
                c + Math.cos(t + Math.PI * 0.66) * c * 0.34,
                c + Math.sin(t + Math.PI * 0.66) * c * 0.34
            );
            ctx.stroke();
        }
    }

    const map = new CanvasTexture(albedo);

    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;

    const bumpMap = new CanvasTexture(height);

    bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping;

    return { map, bumpMap };
}

export function flagstoneTexture() {
    const size = 512;

    const canvas = document.createElement('canvas');

    canvas.width = canvas.height = size;

    const g = canvas.getContext('2d');

    if (!g) throw new Error('2d context unavailable');

    const rand = mulberry32(23);

    g.fillStyle = '#0c0a08';
    g.fillRect(0, 0, size, size);

    let y = 0;

    while (y < size) {
        const rowH = 30 + rand() * 20;

        let x = -rand() * 60;

        while (x < size) {
            const w = 50 + rand() * 50;

            const l = 24 + rand() * 20;

            g.fillStyle = `rgb(${l + 6},${l + 2},${l - 3})`;
            g.fillRect(x + 2, y + 2, w - 4, rowH - 4);
            g.fillStyle = `rgba(255,220,160,${0.03 + rand() * 0.05})`;
            g.fillRect(x + 2, y + 2, w - 4, 2);
            x += w;
        }

        y += rowH;
    }

    g.globalCompositeOperation = 'destination-in';

    const mask = g.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.12,
        size / 2,
        size / 2,
        size / 2
    );

    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mask;
    g.fillRect(0, 0, size, size);

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

export function radialTexture(stops: [number, string][], size = 64) {
    const canvas = document.createElement('canvas');

    canvas.width = canvas.height = size;

    const g = canvas.getContext('2d');

    if (g) {
        const grad = g.createRadialGradient(
            size / 2,
            size / 2,
            0,
            size / 2,
            size / 2,
            size / 2
        );

        stops.forEach(([o, c]) => grad.addColorStop(o, c));
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
    }

    const t = new CanvasTexture(canvas);

    t.colorSpace = SRGBColorSpace;

    return t;
}
