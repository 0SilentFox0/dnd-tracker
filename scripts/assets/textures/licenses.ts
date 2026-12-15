import type { TextureRow } from './csv';

const MARKER = '## Generated textures';

export function renderLicenses(
    rows: readonly TextureRow[],
    legacy: string
): string {
    const head = legacy.split(MARKER)[0].trimEnd();

    const sorted = [...rows].sort((a, b) => a.key.localeCompare(b.key));

    const lines = sorted.map((r) =>
        r.source === 'ambientcg'
            ? `| ${r.key}.webp | CC0 1.0 (ambientCG) | ${r.sourceRef} |`
            : `| ${r.key}.webp | Proprietary generated asset | FLUX.1 schnell, seed ${r.seed} |`
    );

    return [
        head,
        '',
        MARKER,
        '',
        '| File | License | Origin |',
        '| --- | --- | --- |',
        ...lines,
        '',
    ].join('\n');
}
