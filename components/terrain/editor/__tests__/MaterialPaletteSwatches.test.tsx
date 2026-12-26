// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MaterialPalette } from '@/components/terrain/editor/panel/MaterialPalette';

const swatches = vi.hoisted(() => ({ map: new Map<string, string>() }));

vi.mock('@/lib/hooks/terrain/editor/useMaterialSwatches', () => ({ useMaterialSwatches: () => swatches.map }));

describe('MaterialPalette swatches', () => {
    it('shows the rendered swatch instead of the raw texture when one is ready', () => {
        swatches.map = new Map([['grass', 'data:image/webp;base64,AAAA']]);

        const { container } = render(
            <MaterialPalette mode="location" style="color" value="grass" onChange={() => {}} />
        );

        expect(container.querySelector('img[src="data:image/webp;base64,AAAA"]')).toBeTruthy();
    });

    it('falls back to the raw texture for materials without a swatch', () => {
        swatches.map = new Map();

        const { container } = render(
            <MaterialPalette mode="location" style="color" value="grass" onChange={() => {}} />
        );

        expect(container.querySelectorAll('img').length).toBeGreaterThan(0);
        expect(container.querySelector('img[src^="data:"]')).toBeNull();
    });
});
