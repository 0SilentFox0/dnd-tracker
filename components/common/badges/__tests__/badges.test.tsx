// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { valueSizeClass } from '../badge-size';
import { HeartBadge } from '../HeartBadge';
import { HexBadge } from '../HexBadge';
import { ShieldBadge } from '../ShieldBadge';

describe('valueSizeClass', () => {
    it.each([
        [7, 'text-lg'],
        [39, 'text-lg'],
        [256, 'text-base'],
        [1230, 'text-sm'],
        [155000, 'text-xs'],
    ])('%s -> %s', (value, cls) => {
        expect(valueSizeClass(value)).toBe(cls);
    });
});

describe('badges', () => {
    it('heart exposes label and value without arbitrary text sizes', () => {
        const { container } = render(<HeartBadge value={1230} label="HP" />);

        expect(screen.getByLabelText('HP')).toBeTruthy();
        expect(screen.getByText('1230')).toBeTruthy();
        expect(container.innerHTML).not.toContain('text-[');
    });

    it('shield and hex render value', () => {
        render(
            <>
                <ShieldBadge value={13} label="AC" />
                <HexBadge value="+2" label="DEX" tone="accent" />
            </>
        );
        expect(screen.getByLabelText('AC')).toBeTruthy();
        expect(screen.getByLabelText('DEX').className).toContain('text-hud-accent-fg');
    });
});
