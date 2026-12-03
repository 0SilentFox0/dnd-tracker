// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Label } from '@/components/ui/label';

describe('Label variants', () => {
    it('hud (default) carries the HUD typography', () => {
        render(<Label className="extra">hud</Label>);

        const el = screen.getByText('hud');

        expect(el.className).toContain('hud-sc');
        expect(el.className).toContain('extra');
    });

    it('plain is styled only by className', () => {
        render(
            <Label variant="plain" className="extra">
                plain
            </Label>
        );

        const el = screen.getByText('plain');

        expect(el.className).toBe('extra');
        expect(el.className).not.toContain('hud-sc');
    });
});
