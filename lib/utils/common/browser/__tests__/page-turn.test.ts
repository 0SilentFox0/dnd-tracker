// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { finishTurn, type TurnDirection,turnPage } from '../page-turn';

function book(texts: string[]) {
    const root = document.createElement('div');

    root.innerHTML =
        texts
            .map(
                (text, i) =>
                    `<section data-book-page="${i}" id="p${i}"><input id="f${i}" name="n" autofocus><p>${text}</p></section>`
            )
            .join('') + '<div data-book-overlay></div>';
    document.body.append(root);

    return root;
}

const overlayOf = (root: HTMLElement) =>
    root.querySelector<HTMLElement>('[data-book-overlay]')!;

const textOf = (root: HTMLElement, selector: string) =>
    overlayOf(root).querySelector(selector)?.textContent ?? '';

function turn(
    root: HTMLElement,
    direction: TurnDirection,
    texts: string[],
    strips = 7
) {
    turnPage(root, {
        direction,
        ms: 700,
        strips,
        commit: () => {
            root.querySelectorAll('p').forEach((p, i) => {
                p.textContent = texts[i];
            });
        },
    });
}

describe('turnPage', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('forward: old right on the front, new left on the back, old left resting', () => {
        const root = book(['old-left', 'old-right']);

        turn(root, 'forward', ['new-left', 'new-right']);

        expect(textOf(root, '.book-face[data-side="front"]')).toBe('old-right');
        expect(textOf(root, '.book-face[data-side="back"]')).toBe('new-left');
        expect(textOf(root, '.book-resting')).toBe('old-left');
        expect(overlayOf(root).querySelectorAll('.book-strip')).toHaveLength(7);
    });

    it('back: new right on the front, old left on the back, old right resting', () => {
        const root = book(['old-left', 'old-right']);

        turn(root, 'back', ['new-left', 'new-right']);

        expect(textOf(root, '.book-face[data-side="front"]')).toBe('new-right');
        expect(textOf(root, '.book-face[data-side="back"]')).toBe('old-left');
        expect(textOf(root, '.book-resting')).toBe('old-right');
    });

    it('keeps no id, name or autofocus in the copies', () => {
        const root = book(['a', 'b']);

        turn(root, 'forward', ['c', 'd']);

        expect(
            overlayOf(root).querySelectorAll('[id], [name], [autofocus]')
        ).toHaveLength(0);
    });

    it('a second turn replaces the first one', () => {
        const root = book(['a', 'b']);

        turn(root, 'forward', ['c', 'd']);
        turn(root, 'forward', ['e', 'f']);

        expect(overlayOf(root).querySelectorAll('[data-root]')).toHaveLength(1);
        expect(textOf(root, '.book-face[data-side="front"]')).toBe('d');
    });

    it('finishTurn empties the overlay', () => {
        const root = book(['a', 'b']);

        turn(root, 'forward', ['c', 'd']);
        finishTurn(root);

        expect(overlayOf(root).childElementCount).toBe(0);
    });

    it('clears the overlay by timer when animationend never comes', () => {
        const root = book(['a', 'b']);

        turn(root, 'forward', ['c', 'd']);
        vi.advanceTimersByTime(800);

        expect(overlayOf(root).childElementCount).toBe(0);
    });

    it('clears the overlay on the animationend of the root strip only', () => {
        const root = book(['a', 'b']);

        turn(root, 'forward', ['c', 'd']);

        const end = () => new Event('animationend', { bubbles: true });

        overlayOf(root).querySelector('.book-face')!.dispatchEvent(end());
        expect(overlayOf(root).childElementCount).toBeGreaterThan(0);

        overlayOf(root).querySelector('[data-root]')!.dispatchEvent(end());
        expect(overlayOf(root).childElementCount).toBe(0);
    });

    it('one page: blank back forward, the old page stays under on the way back', () => {
        const root = book(['old']);

        turn(root, 'forward', ['new'], 1);
        expect(textOf(root, '.book-face[data-side="front"]')).toBe('old');
        expect(textOf(root, '.book-face[data-side="back"]')).toBe('');
        expect(overlayOf(root).querySelector('.book-resting')).toBeNull();

        turn(root, 'back', ['older'], 1);
        expect(textOf(root, '.book-face[data-side="front"]')).toBe('older');
        expect(textOf(root, '.book-resting')).toBe('new');
    });
});
