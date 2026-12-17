// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HudToolbar } from '../HudToolbar';

afterEach(cleanup);

describe('HudToolbar', () => {
    it('default is a palette panel, not a dark slab', () => {
        render(<HudToolbar label="Tools" />);

        const bar = screen.getByRole('toolbar');

        expect(bar.className).toContain('bg-[var(--palette-panel)]');
        expect(bar.className).not.toContain('bg-black/70');
        expect(bar.className).toContain('flex-row');
    });

    it('framed uses the panel frame and tool column', () => {
        render(<HudToolbar label="Tools" framed />);

        const bar = screen.getByRole('toolbar');

        expect(bar.className).toContain('hud-frame-panel');
        expect(bar.className).toContain('hud-tool-col');
        expect(bar.className).toContain('hud-tool-col-h');
        expect(bar.className).not.toContain('rounded-lg');
    });

    it('framed vertical adds the vertical column', () => {
        render(<HudToolbar label="Tools" framed orientation="vertical" />);

        const bar = screen.getByRole('toolbar');

        expect(bar.className).toContain('hud-tool-col-v');
        expect(bar.className).toContain('flex-col');
        expect(bar.getAttribute('aria-orientation')).toBe('vertical');
    });
});
