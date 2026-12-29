'use client';

import { type RefObject, useEffect } from 'react';

import { clamp } from '@/lib/utils/common/clamp';

/** A chip the scroll box would show only in part; offsets ignore animations and the stage scale */
export const isCutOff = (
    chip: Pick<HTMLElement, 'offsetLeft' | 'offsetWidth'>,
    view: Pick<HTMLElement, 'scrollLeft' | 'clientWidth'>
) =>
    chip.offsetLeft < view.scrollLeft - 1 ||
    chip.offsetLeft + chip.offsetWidth > view.scrollLeft + view.clientWidth + 1;

/** The scroll position that shows the whole chip */
export const scrollToWhole = (
    chip: Pick<HTMLElement, 'offsetLeft' | 'offsetWidth'>,
    view: Pick<HTMLElement, 'scrollLeft' | 'clientWidth'>
) =>
    clamp(
        view.scrollLeft,
        chip.offsetLeft + chip.offsetWidth - view.clientWidth,
        chip.offsetLeft
    );

/** Marks what the horizontal scroll box cuts with `data-cut`; it stays focusable */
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
                chip.toggleAttribute('data-cut', isCutOff(chip, el));
        };

        const reveal = ({ target }: FocusEvent) => {
            const chip = chips.find((c) => c.contains(target as Node));

            if (chip) el.scrollLeft = scrollToWhole(chip, el);
        };

        const resize = new ResizeObserver(update);

        for (const node of [el, ...chips]) resize.observe(node);

        el.addEventListener('scroll', update, { passive: true });
        el.addEventListener('focusin', reveal);
        update();

        return () => {
            resize.disconnect();
            el.removeEventListener('scroll', update);
            el.removeEventListener('focusin', reveal);

            for (const chip of chips) chip.removeAttribute('data-cut');
        };
    }, [track, on, content]);
}
