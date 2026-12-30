'use client';

import { type RefObject, useEffect } from 'react';

import { openShareOf } from '@/lib/utils/common/hud-layout/drawn-share';
import type { HudSize } from '@/lib/utils/common/hud-layout/types';

const CONTENT = '[data-preview] > [data-hud-slot] > *';

/** What the previews paint: the slot's own children, not the slot */
const contentOf = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>(CONTENT)]
        // the copy under the pointer is not on the screen
        .filter((el) => !el.closest('[data-ghost]'))
        .flatMap((el) =>
            el.classList.contains('hud-slot-body')
                ? ([...el.children] as HTMLElement[])
                : [el]
        );

/** Measures the previews on the stage and reports how much of the screen stays open */
export function useDrawnShare(
    stage: RefObject<HTMLElement | null>,
    screen: HudSize,
    report: (share: number) => void
) {
    const { w, h } = screen;

    useEffect(() => {
        const root = stage.current;

        if (!root) return;

        let frame = 0;

        const measure = () => {
            const origin = root.getBoundingClientRect();

            const scale = origin.width / w;

            // nothing is laid out yet
            if (!scale) return;

            const rects = contentOf(root).map((el) => {
                const r = el.getBoundingClientRect();

                return {
                    x: (r.left - origin.left) / scale,
                    y: (r.top - origin.top) / scale,
                    w: r.width / scale,
                    h: r.height / scale,
                };
            });

            report(openShareOf(rects, { w, h }));
        };

        const later = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(measure);
        };

        const resize = new ResizeObserver(later);

        const watch = () => {
            resize.disconnect();

            for (const el of contentOf(root)) resize.observe(el);

            later();
        };

        const mutation = new MutationObserver(watch);

        mutation.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class', 'hidden'],
        });
        watch();

        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            mutation.disconnect();
        };
    }, [stage, w, h, report]);
}
