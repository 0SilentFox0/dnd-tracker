import { splitRecords } from '../stamps/csv';

export interface TextureRow {
    key: string;
    layer: 'ground' | 'wallfill';
    family: string;
    variant: number;
    biome: string;
    source: 'flux' | 'ambientcg';
    prompt: string;
    seed: number;
    sourceRef: string;
}

const COLUMNS = [
    'key',
    'layer',
    'family',
    'variant',
    'biome',
    'source',
    'prompt',
    'seed',
    'source_ref',
] as const;

function toRow(cells: string[]): TextureRow {
    const r = Object.fromEntries(COLUMNS.map((c, i) => [c, cells[i] ?? '']));

    if (!r.key) throw new Error('Missing key');

    if (r.layer !== 'ground' && r.layer !== 'wallfill')
        throw new Error(`Unknown layer "${r.layer}"`);

    if (r.source !== 'flux' && r.source !== 'ambientcg')
        throw new Error(`Unknown source "${r.source}"`);

    const variant = Number(r.variant);

    const seed = Number(r.seed);

    if (!Number.isInteger(variant) || variant < 1)
        throw new Error(`Invalid variant "${r.variant}"`);

    if (!Number.isInteger(seed) || seed < 1)
        throw new Error(`Invalid seed "${r.seed}"`);

    return {
        key: r.key,
        layer: r.layer,
        family: r.family,
        variant,
        biome: r.biome,
        source: r.source,
        prompt: r.prompt,
        seed,
        sourceRef: r.source_ref,
    };
}

export function parseTextureCsv(text: string): TextureRow[] {
    const [header, ...body] = splitRecords(text);

    if (!header || header.cells.join(',') !== COLUMNS.join(','))
        throw new Error('Line 1: unexpected header');

    const seen = new Set<string>();

    return body.map(({ line, cells }) => {
        try {
            const row = toRow(cells);

            if (seen.has(row.key)) throw new Error(`Duplicate key "${row.key}"`);

            seen.add(row.key);

            return row;
        } catch (e) {
            throw new Error(`Line ${line}: ${(e as Error).message}`);
        }
    });
}
