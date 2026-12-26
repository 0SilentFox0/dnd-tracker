import { describe, expect, it, vi } from 'vitest';

import { slideMenuItems } from '../slide-menu-items';

import type { Slide } from '@/types/media/show';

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

    describe('cover item', () => {
        const cover = (coverId: string | null, saved = ['s1']) => ({
            coverId,
            savedIds: new Set(saved),
            toggle: vi.fn(),
        });

        const coverItem = (slide: Slide, c: ReturnType<typeof cover>) =>
            slideMenuItems(slide, t, t, { cover: c }).find((i) =>
                /Cover|cover/.test(i.label)
            );

        it('sets the cover for a saved slide', () => {
            const c = cover(null);

            const item = coverItem(image, c);

            expect(item?.label).toBe('slideMenu.makeCover');
            expect(item?.disabled).toBe(false);

            item?.onSelect?.({} as never);

            expect(c.toggle).toHaveBeenCalledWith('s1', false);
        });

        it('clears the cover when the slide is the cover', () => {
            const c = cover('s1');

            const item = coverItem(image, c);

            expect(item?.label).toBe('slideMenu.clearCover');

            item?.onSelect?.({} as never);

            expect(c.toggle).toHaveBeenCalledWith('s1', true);
        });

        it('disables for an unsaved slide', () => {
            const item = coverItem(image, cover(null, []));

            expect(item?.label).toBe('slideMenu.coverUnsaved');
            expect(item?.disabled).toBe(true);
        });

        it('disables for an audience slide', () => {
            const item = coverItem({ ...image, audience: ['u1'] }, cover(null));

            expect(item?.label).toBe('slideMenu.coverRestricted');
            expect(item?.disabled).toBe(true);
        });
    });
});
