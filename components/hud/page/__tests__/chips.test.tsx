// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { stubStripLayout } from '@/components/hud/__tests__/strip-layout';
import { HudChipTabs, HudPill, HudStatChip } from '@/components/hud/page';

afterEach(cleanup);

describe('HudChipTabs', () => {
    afterEach(() => vi.restoreAllMocks());

    it('centres the active chip in its strip and never scrolls the page', () => {
        stubStripLayout((el) => el.getAttribute('aria-pressed') === 'true');

        const page = vi
            .spyOn(Element.prototype, 'scrollIntoView')
            .mockReturnValue(undefined);

        render(
            <HudChipTabs
                ariaLabel="Розділ"
                items={[
                    { key: 'a', label: 'Перший', active: false },
                    { key: 'b', label: 'Другий', active: true },
                ]}
            />
        );

        expect(
            screen.getByRole('navigation', { name: 'Розділ' }).scrollLeft
        ).toBe(350);
        expect(page).not.toHaveBeenCalled();
    });
});

describe('HudStatChip', () => {
    it('shows the value and the short caption, with an optional accessible label', () => {
        render(<HudStatChip short="AC" value={15} label="Клас броні" />);

        const chip = screen.getByLabelText('Клас броні');

        expect(chip.textContent).toBe('15AC');
    });
});

describe('HudPill', () => {
    it('renders the role tone with the metal-fill class', () => {
        render(<HudPill tone="role">Активний</HudPill>);

        expect(screen.getByText('Активний').className).toContain('metal-gold');
        expect(screen.getByText('Активний').className).toContain('metal-fill');
    });

    it('is 24px tall with a 4px radius', () => {
        render(<HudPill>x</HudPill>);

        expect(screen.getByText('x').className).toContain('h-6');
        expect(screen.getByText('x').className).toContain('rounded-sm');
    });

    it('renders an icon before the text', () => {
        render(<HudPill icon={<i data-testid="ico" />}>AoE</HudPill>);

        expect(
            screen
                .getByText('AoE')
                .firstElementChild?.getAttribute('data-testid')
        ).toBe('ico');
    });
});
