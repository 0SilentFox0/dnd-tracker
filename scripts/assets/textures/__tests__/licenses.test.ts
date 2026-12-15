import { describe, expect, it } from 'vitest';

import type { TextureRow } from '../csv';
import { renderLicenses } from '../licenses';

const row = (key: string, source: TextureRow['source']): TextureRow => ({
    key,
    layer: 'ground',
    family: key,
    variant: 1,
    biome: 'x',
    source,
    prompt: 'p',
    seed: 7,
    sourceRef: 'Moss001',
});

describe('renderLicenses', () => {
    const legacy = '# Textures\n\nlegacy table\n';

    it('is deterministic and sorted by key', () => {
        const a = renderLicenses([row('b-1', 'flux'), row('a-1', 'ambientcg')], legacy);

        const b = renderLicenses([row('a-1', 'ambientcg'), row('b-1', 'flux')], legacy);

        expect(a).toBe(b);
        expect(a.indexOf('a-1.webp')).toBeLessThan(a.indexOf('b-1.webp'));
        expect(a).toContain('CC0 1.0 (ambientCG) | Moss001');
        expect(a).toContain('Proprietary generated asset');
    });

    it('is idempotent over its own output', () => {
        const once = renderLicenses([row('a-1', 'flux')], legacy);

        expect(renderLicenses([row('a-1', 'flux')], once)).toBe(once);
    });
});
