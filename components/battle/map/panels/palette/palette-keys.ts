import type { KeyboardEvent } from 'react';

const buttonsOf = (scope: Element) =>
    Array.from(scope.querySelectorAll<HTMLElement>('button:not(:disabled)'));

const step = (list: HTMLElement[], from: Element, by: number) =>
    list[(list.indexOf(from as HTMLElement) + by + list.length) % list.length]?.focus();

export const focusGroup = (root: Element, id: string) =>
    root.querySelector<HTMLElement>(`[data-palette-group="${id}"]`)?.focus();

export const focusFirstItem = (root: Element, id: string) =>
    buttonsOf(
        root.querySelector(`[data-palette-flyout="${id}"]`) ?? root
    )[0]?.focus();

/** Returns true when the key opens a group, so the caller can move focus into it. */
export function onPaletteKey(
    e: KeyboardEvent<HTMLElement>,
    opts: { phone: boolean; open: string | null; toggle(id: string): void }
): boolean {
    const { phone, open, toggle } = opts;

    const root = e.currentTarget;

    const target = e.target as HTMLElement;

    const flyout = target.closest<HTMLElement>('[data-palette-flyout]');

    const next = phone ? 'ArrowRight' : 'ArrowDown';

    const prev = phone ? 'ArrowLeft' : 'ArrowUp';

    const move = e.key === next ? 1 : e.key === prev ? -1 : 0;

    if (flyout) {
        if (move) {
            e.preventDefault();
            step(buttonsOf(flyout), target, move);
        } else if (e.key === 'Escape' || (!phone && e.key === 'ArrowLeft')) {
            focusGroup(root, flyout.dataset.paletteFlyout ?? '');
        }

        return false;
    }

    if (move) {
        e.preventDefault();
        step(
            buttonsOf(root).filter((b) => !b.closest('[data-palette-flyout]')),
            target,
            move
        );

        return false;
    }

    const id = target.dataset.paletteGroup;

    if (!id) return false;

    if (!phone && e.key === 'ArrowRight') {
        e.preventDefault();

        if (open === id) focusFirstItem(root, id);
        else toggle(id);

        return open !== id;
    }

    return e.key === 'Enter' || e.key === ' ';
}
