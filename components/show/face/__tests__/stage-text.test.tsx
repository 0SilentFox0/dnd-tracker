// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { SlideCaption } from '../SlideCaption';

afterEach(cleanup);

describe('SlideCaption', () => {
    const slide = { id: 's', imageUrl: '/a.png', title: 'Title' };

    it('canvas variant gets the smaller title scale hook', () => {
        const { container } = render(
            <SlideCaption slide={slide} animated={false} variant="canvas" />
        );

        expect(container.querySelector('.show-caption--canvas')).not.toBeNull();
    });

    it('stage variant does not', () => {
        const { container } = render(<SlideCaption slide={slide} animated={false} />);

        expect(container.querySelector('.show-caption')).not.toBeNull();
        expect(container.querySelector('.show-caption--canvas')).toBeNull();
    });
});

describe('show-stage.css', () => {
    const css = readFileSync(join(__dirname, '../show-stage.css'), 'utf8');

    const rule = (sel: string) => css.slice(css.indexOf(`${sel} {`)).split('}')[0];

    it('fog tone is a bottom-weighted cold veil, no beige radial', () => {
        const fog = rule('.show-fx-tone--fog');

        expect(fog).toContain('to top');
        expect(fog).not.toContain('radial-gradient');
        expect(fog).not.toContain('--stage-ink');
    });

    it('text tables are centred under the paragraph size', () => {
        const table = rule('.show-text-body table');

        expect(table).toContain('margin-inline: auto');
        expect(table).toContain('max-width: 60ch');
        expect(table).toContain('font-size: 0.8em');
    });

    it('caption title scales with the stage, caps at 56px, canvas at 40px', () => {
        expect(rule('.show-caption-title')).toContain('cqw, 56px)');
        expect(rule('.show-caption--canvas .show-caption-title')).toContain('clamp(18px');
    });

    it('caption scrim covers the lower 35%', () => {
        expect(rule('.show-caption')).toContain('transparent 35%');
    });
});
