// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { ZoomControls } from '../view/ZoomControls';

const css = ['', '-tools', '-panels']
    .map((part) => readFileSync(join(process.cwd(), `components/world/world-atlas${part}.css`), 'utf8'))
    .join('');

/** Every `bottom` / `inset` a rule of this selector sets, in any media query. */
const bottomsOf = (selector: string) =>
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, head]) => head.trim() === selector)
        .flatMap(([, , body]) => body.match(/(?:^|[\s;])(?:bottom|inset):[^;]+/g) ?? []);

describe('the corner of the world map stays free of the call dock', () => {
    it('zoom and full screen are lifted by the height of the dock', () => {
        const { container } = render(
            <ZoomControls
                zoom={{ value: 1, min: 1 }}
                actions={{ zoomBy: vi.fn(), reset: vi.fn() }}
                cover
                fullscreen={{ full: false, toggle: vi.fn() }}
            />
        );

        const bottoms = container
            .querySelector('[data-tour="world.zoom"]')
            ?.className.match(/\S*bottom-\S+/g);

        expect(bottoms).toHaveLength(2);
        expect(bottoms?.every((name) => name.includes('var(--map-lift,0px)'))).toBe(true);
    });

    it.each(['.world-map-legend', '.world-journey'])('%s too', (selector) => {
        const bottoms = bottomsOf(selector);

        expect(bottoms.length).toBeGreaterThan(1);
        expect(bottoms.every((rule) => rule.includes('var(--map-lift, 0px)'))).toBe(true);
    });
});
