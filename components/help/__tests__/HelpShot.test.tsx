// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

// preloaded, so that the lazy zoom does not race the query timeout
import '@/components/help/HelpShotZoom';
import { HelpShot } from '@/components/help/HelpShot';
import { searchEscape } from '@/lib/hooks/help';

const shot = {
    id: 'x',
    caption: 'The DM tools',
    meta: {
        width: 1440,
        height: 900,
        box: { x: 10, y: 20.5, w: 30, h: 40 },
    },
};

const frame = () =>
    document.querySelector<HTMLElement>('[data-slot="shot-frame"]');

afterEach(cleanup);

describe('HelpShot', () => {
    it('places the frame by the percentages', () => {
        render(<HelpShot shot={shot} />);

        const { left, top, width, height } = frame()?.style ?? {};

        expect([left, top, width, height]).toEqual([
            '10%',
            '20.5%',
            '30%',
            '40%',
        ]);
        expect(screen.getByRole('figure').textContent).toBe('The DM tools');
    });

    it('serves the file as captured, never wider than its CSS size', () => {
        render(<HelpShot shot={shot} />);

        expect(screen.getByRole('img').getAttribute('src')).toBe(
            '/help-shots/x.webp'
        );
        expect(screen.getByRole('figure').style.maxWidth).toContain('1440px');
    });

    it('has no frame for a whole screen', () => {
        render(
            <HelpShot shot={{ ...shot, meta: { ...shot.meta, box: null } }} />
        );

        expect(frame()).toBeNull();
    });

    it('opens a large view on click', async () => {
        render(<HelpShot shot={shot} />);
        fireEvent.click(screen.getByRole('button'));

        expect(await screen.findByRole('dialog')).toBeTruthy();
    });

    it('closes by the Esc of the search window when it is inside it', async () => {
        render(<HelpShot shot={shot} inWindow />);
        fireEvent.click(screen.getByRole('button'));
        await screen.findByRole('dialog');

        act(() => {
            expect(searchEscape.take()).toBe(true);
        });

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(searchEscape.take()).toBe(false);
    });
});
