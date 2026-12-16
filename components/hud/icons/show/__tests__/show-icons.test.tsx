// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import * as icons from '..';

const all = Object.entries(icons).filter(
    (e): e is [string, (typeof icons.AnimateIcon)] => typeof e[1] === 'function'
);

describe('show icons', () => {
    it('exports twenty-five icons', () => {
        expect(all).toHaveLength(25);
    });

    it.each(all)('%s renders an aria-hidden svg', (_name, Icon) => {
        const { container } = render(<Icon className="custom" />);

        const svg = container.querySelector('svg');

        expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
        expect(svg?.getAttribute('aria-hidden')).toBe('true');
        expect(svg?.getAttribute('class')).toContain('custom');
    });
});
