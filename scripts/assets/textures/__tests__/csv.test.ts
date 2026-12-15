import { describe, expect, it } from 'vitest';

import { parseTextureCsv } from '../csv';

const HEADER = 'key,layer,family,variant,biome,source,prompt,seed,source_ref';

describe('parseTextureCsv', () => {
    it('parses quoted prompts with commas', () => {
        const [row] = parseTextureCsv(
            `${HEADER}\nmoss-1,ground,moss,1,forest,flux,"damp moss, soft",42,`
        );

        expect(row).toEqual({
            key: 'moss-1',
            layer: 'ground',
            family: 'moss',
            variant: 1,
            biome: 'forest',
            source: 'flux',
            prompt: 'damp moss, soft',
            seed: 42,
            sourceRef: '',
        });
    });

    it('accepts a header-only file', () => {
        expect(parseTextureCsv(`${HEADER}\n`)).toEqual([]);
    });

    it('rejects duplicate keys', () => {
        expect(() =>
            parseTextureCsv(
                `${HEADER}\na-1,ground,a,1,x,flux,p,1,\na-1,ground,a,2,x,flux,p,2,`
            )
        ).toThrow(/Duplicate key/);
    });

    it('rejects a wrong header and unknown layer', () => {
        expect(() => parseTextureCsv('key\n')).toThrow(/header/);
        expect(() =>
            parseTextureCsv(`${HEADER}\na-1,floor,a,1,x,flux,p,1,`)
        ).toThrow(/layer/);
    });
});
