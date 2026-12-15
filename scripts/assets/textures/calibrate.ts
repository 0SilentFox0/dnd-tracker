import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

import { edgeSeam, focusRatio, lumaStats } from './metrics';

const ROOT = process.cwd();

export interface TileMeasure {
    file: string;
    seam: number;
    mean: number;
    sigma: number;
    focus: number;
}

export async function measureTile(path: string): Promise<TileMeasure> {
    const { data, info } = await sharp(path)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const px = new Uint8Array(data);

    const { mean, sigma } = lumaStats(px, info.width, info.height);

    return {
        file: path,
        seam: edgeSeam(px, info.width, info.height),
        mean,
        sigma,
        focus: focusRatio(px, info.width, info.height),
    };
}

export const quantile = (values: number[], q: number): number => {
    const sorted = [...values].sort((a, b) => a - b);

    return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};

export function existingTilePaths(root = ROOT): {
    ground: string[];
    wallfill: string[];
    textures: string[];
} {
    const list = (dir: string, ext: RegExp) =>
        readdirSync(join(root, dir))
            .filter((f) => ext.test(f))
            .map((f) => join(root, dir, f));

    return {
        ground: list('public/assets/battle-tiles/ground', /\.png$/),
        wallfill: list('public/assets/battle-tiles/wallfill', /\.png$/),
        textures: list('public/assets/textures', /\.webp$/),
    };
}

async function main() {
    const sets = existingTilePaths();

    for (const [name, paths] of Object.entries(sets)) {
        const all = await Promise.all(paths.map(measureTile));

        const line = (label: string, v: number[]) =>
            `${label} p50=${quantile(v, 0.5).toFixed(3)} p95=${quantile(v, 0.95).toFixed(3)} max=${Math.max(...v).toFixed(3)} min=${Math.min(...v).toFixed(3)}`;

        console.log(`${name} (${all.length})`);
        console.log(' ', line('seam ', all.map((m) => m.seam)));
        console.log(' ', line('mean ', all.map((m) => m.mean)));
        console.log(' ', line('sigma', all.map((m) => m.sigma)));
        console.log(' ', line('focus', all.map((m) => m.focus)));
    }
}

if (process.argv[1]?.endsWith('calibrate.ts')) main();
