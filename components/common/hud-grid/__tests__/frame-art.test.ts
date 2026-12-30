import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const art = (palette: string, file: string) =>
    readFileSync(`public/hud/frames/${palette}/${file}`, 'utf8');

describe.each(['tavern', 'parchment'])('%s panel frame', (palette) => {
    it('has a line-only copy: the same art without its own fill', () => {
        const unfilled = art(palette, 'panel.svg')
            .replace(/<linearGradient id='f'.*?<\/linearGradient>/, '')
            .replace("fill='url(#f)'", "fill='none'");

        expect(art(palette, 'panel-line.svg')).toBe(unfilled);
    });
});
