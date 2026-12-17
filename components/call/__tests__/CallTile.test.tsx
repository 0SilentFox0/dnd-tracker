// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CallTile } from '../room/CallTile';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('../room/call-frame.css', () => ({}));

afterEach(cleanup);

const tile = (speaking: boolean) => ({
    id: 'u1',
    name: 'Ann',
    isLocal: false,
    isDM: false,
    speaking,
    micMuted: false,
    cameraTrack: null,
    lastSpokeAt: 0,
});

const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;

describe('CallTile frame', () => {
    it('exposes the accent as a css variable and its source', () => {
        const { container } = render(
            <CallTile
                tile={tile(false)}
                accent={{ source: 'class', color: '#3b82f6' }}
            />
        );

        expect(root(container).classList.contains('call-frame')).toBe(true);
        expect(root(container).style.getPropertyValue('--call-accent')).toBe(
            '#3b82f6'
        );
        expect(root(container).dataset.accent).toBe('class');
    });

    it('marks the speaking state for the css glow', () => {
        const { container, rerender } = render(<CallTile tile={tile(false)} />);

        expect(root(container).dataset.speaking).toBeUndefined();

        rerender(<CallTile tile={tile(true)} />);

        expect(root(container).dataset.speaking).toBe('true');
    });
});
