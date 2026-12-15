// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import * as palette from '../palette';

const icons = Object.entries(palette).filter(([name]) =>
    name.endsWith('GroupIcon')
);

describe('palette group icons', () => {
    it('covers the seven palette groups', () => {
        expect(icons).toHaveLength(7);
    });

    it.each(icons)('%s renders an aria-hidden stroke svg', (_name, Icon) => {
        const { container } = render(<Icon className="custom" />);

        const svg = container.querySelector('svg');

        expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
        expect(svg?.getAttribute('aria-hidden')).toBe('true');
        expect(svg?.getAttribute('class')).toContain('custom');
    });
});
