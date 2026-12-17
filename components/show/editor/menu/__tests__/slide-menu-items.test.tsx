import { describe, expect, it, vi } from 'vitest';

import { slideMenuItems } from '../slide-menu-items';

import type { Slide } from '@/types/show';

const t = ((k: string) => k) as never;

const image: Slide = { id: 's1', imageUrl: 'https://x/a.webp' };

const actions = () => ({
    duplicate: vi.fn(),
    replaceImage: vi.fn(),
    startFrom: vi.fn(),
    copyTo: vi.fn(),
    toggleHidden: vi.fn(),
    remove: vi.fn(),
    move: vi.fn(),
});

const labels = (items: { label: string }[]) => items.map((i) => i.label);

describe('slideMenuItems', () => {
    it('offers no replace-image for a text slide', () => {
        const items = slideMenuItems(
            { id: 's2', kind: 'text', text: 'x' },
            t,
            t,
            actions()
        );

        expect(labels(items)).not.toContain('slideMenu.replaceImage');
    });

    it('shows the unhide label for a hidden slide', () => {
        const items = slideMenuItems(
            { ...image, hidden: true },
            t,
            t,
            actions()
        );

        expect(labels(items)).toContain('slideMenu.unhide');
        expect(labels(items)).not.toContain('slideMenu.hide');
    });

    it('disables move at the edges', () => {
        const items = slideMenuItems(image, t, t, actions(), {
            first: true,
            last: true,
        });

        const moves = items.filter((i) => i.label.startsWith('grid.move'));

        expect(moves).toHaveLength(2);
        expect(moves.every((m) => m.disabled)).toBe(true);
    });

    it('calls each action with the slide id', () => {
        const a = actions();

        const pickFile = vi.fn();

        const items = slideMenuItems(image, t, t, a, { pickFile });

        items.forEach((i) => i.onSelect?.({} as never));

        expect(a.duplicate).toHaveBeenCalledWith('s1');
        expect(pickFile).toHaveBeenCalled();
        expect(a.startFrom).toHaveBeenCalledWith('s1');
        expect(a.copyTo).toHaveBeenCalledWith('s1');
        expect(a.toggleHidden).toHaveBeenCalledWith('s1');
        expect(a.remove).toHaveBeenCalledWith('s1');
        expect(a.move).toHaveBeenCalledWith('s1', -1);
        expect(a.move).toHaveBeenCalledWith('s1', 1);
    });
});
