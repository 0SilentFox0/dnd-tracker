'use client';

import { type RefObject, useEffect } from 'react';

/** A chip the scroll box would show only in part; offsets ignore animations and the stage scale */
export const isCutOff = (
    chip: Pick<HTMLElement, 'offsetLeft' | 'offsetWidth'>,
    view: Pick<HTMLElement, 'scrollLeft' | 'clientWidth'>
) =>
    chip.offsetLeft < view.scrollLeft - 1 ||
    chip.offsetLeft + chip.offsetWidth > view.scrollLeft + view.clientWidth + 1;

/** Hides what the horizontal scroll box cuts; it keeps its room, so scrolling still works */
export function useWholeChips(
    track: RefObject<HTMLElement | null>,
    on: boolean,
    /** changes with the chips themselves */
    content: string
) {
    useEffect(() => {
        const el = track.current;

        if (!on || !el) return;

        const chips = [...el.children] as HTMLElement[];

        const update = () => {
            for (const chip of chips)
                chip.style.visibility = isCutOff(chip, el) ? 'hidden' : '';
        };

        const resize = new ResizeObserver(update);

        for (const node of [el, ...chips]) resize.observe(node);

        el.addEventListener('scroll', update, { passive: true });
        update();

        return () => {
            resize.disconnect();
            el.removeEventListener('scroll', update);

            for (const chip of chips) chip.style.visibility = '';
        };
    }, [track, on, content]);
}
