// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ArtToolBar } from '../ArtToolBar';

import { makeT } from '@/lib/i18n/test/mock-t';

vi.mock('next-intl', async (orig) => ({
    ...(await orig<object>()),
    useTranslations: (namespace?: string) => makeT(namespace),
}));

afterEach(cleanup);

function makeArt(overrides: Record<string, unknown> = {}) {
    return {
        tool: null,
        setTool: vi.fn(),
        clearNotice: vi.fn(),
        brush: { size: 1, setSize: vi.fn() },
        ...overrides,
    };
}

describe('ArtToolBar', () => {
    it('splits the tools into titled subgroups', () => {
        render(<ArtToolBar art={makeArt() as never} />);

        ['draw', 'erase', 'decor'].forEach((key) =>
            expect(
                screen.getByRole('group', {
                    name: `maps.editor.art.toolGroups.${key}`,
                })
            ).toBeTruthy()
        );
        expect(
            screen.queryByRole('button', { name: 'maps.editor.stamps.select' })
        ).toBeNull();
    });

    it('shows the brush size as a three-way segmented control only for brush tools', () => {
        const art = makeArt({ tool: 'floor' });

        const { rerender } = render(<ArtToolBar art={art as never} />);

        const group = screen.getByRole('radiogroup', {
            name: 'maps.editor.art.brushSize',
        });

        expect(group.querySelectorAll('[role="radio"]')).toHaveLength(3);

        fireEvent.click(screen.getByRole('radio', { name: '3' }));

        expect(art.brush.setSize).toHaveBeenCalledWith(3);

        rerender(<ArtToolBar art={makeArt({ tool: 'wall' }) as never} />);

        expect(screen.queryByRole('radiogroup')).toBeNull();
    });

    it('treats the stamp chip as active for the stamp-select tool too', () => {
        render(<ArtToolBar art={makeArt({ tool: 'stamp-select' }) as never} />);

        const chip = screen.getByRole('button', {
            name: 'maps.editor.stamps.tool',
        });

        expect(chip.getAttribute('aria-pressed')).toBe('true');
    });
});
