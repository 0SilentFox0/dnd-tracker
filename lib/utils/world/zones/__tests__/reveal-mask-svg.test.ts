import { describe, expect, it } from 'vitest';

import { revealMaskUrl } from '@/lib/utils/world/zones/reveal-mask-svg';

const decode = (url: string) =>
    decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2));

describe('revealMaskUrl', () => {
    it('is null without revealed shapes', () => {
        expect(
            revealMaskUrl({ width: 1000, height: 500, radius: 0.04, shapes: [] })
        ).toBeNull();
    });

    it('maps normalized shapes into map pixels with radius in width units', () => {
        const svg = decode(
            revealMaskUrl({
                width: 1000,
                height: 500,
                radius: 0.04,
                shapes: [
                    { t: 'p', x: 0.5, y: 0.5 },
                    { t: 's', x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4 },
                ],
            }) ?? ''
        );

        expect(svg).toContain('viewBox="0 0 1000 500"');
        expect(svg).toContain('<circle cx="500" cy="250" r="40"/>');
        expect(svg).toContain('x1="100" y1="100" x2="300" y2="200"');
        expect(svg).toContain('stroke-width="80"');
        // the default filter region (bbox ±10%) would clip the feather into a square
        expect(svg).toContain('filterUnits="userSpaceOnUse" x="0" y="0" width="1000" height="500"');
    });
});
