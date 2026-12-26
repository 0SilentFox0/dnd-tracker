'use client';

import { memo, type RefObject, useEffect, useRef } from 'react';

const BLEED_WIDTH = 96;

const REDRAW_MS = 5000;

const SOURCES = '[data-map-bleed-source] canvas, [data-map-bleed-source] img';

/** Blurred, stretched copy of the map background that fills the edge gap around the grid. */
export const MapBleed = memo(function MapBleed({
    sourceRef,
    rotated,
}: {
    sourceRef: RefObject<HTMLElement | null>;
    rotated: boolean;
}) {
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        // what the last copy was made of: a still map is not copied again
        let drawn = '';

        const draw = () => {
            const canvas = ref.current;

            const root = sourceRef.current;

            const content = root?.querySelector('[data-map-content]');

            if (!canvas || !root || !content) return;

            const frame = content.getBoundingClientRect();

            if (frame.width <= 0 || frame.height <= 0) return;

            const scale = BLEED_WIDTH / frame.width;

            const sources = [
                ...root.querySelectorAll<HTMLCanvasElement | HTMLImageElement>(
                    SOURCES
                ),
            ]
                .filter(
                    (el) => !(el instanceof HTMLImageElement) || el.complete
                )
                .map((el) => ({ el, r: el.getBoundingClientRect() }));

            const madeOf = JSON.stringify([
                rotated,
                frame.width,
                frame.height,
                sources.map(({ el, r }) => [
                    el instanceof HTMLImageElement
                        ? el.currentSrc || el.src
                        : `${el.width}x${el.height}:${el.dataset.paint}`,
                    r.left - frame.left,
                    r.top - frame.top,
                    r.width,
                    r.height,
                ]),
            ]);

            if (madeOf === drawn) return;

            canvas.width = BLEED_WIDTH;
            canvas.height = Math.max(1, Math.round(frame.height * scale));

            const ctx = canvas.getContext('2d');

            if (!ctx) return;

            drawn = madeOf;

            for (const { el, r } of sources) {

                const x = (r.left - frame.left) * scale;

                const y = (r.top - frame.top) * scale;

                const w = r.width * scale;

                const h = r.height * scale;

                if (w <= 0 || h <= 0) continue;

                try {
                    if (rotated) {
                        ctx.save();
                        ctx.translate(x + w, y);
                        ctx.rotate(Math.PI / 2);
                        ctx.drawImage(el, 0, 0, h, w);
                        ctx.restore();
                    } else {
                        ctx.drawImage(el, x, y, w, h);
                    }
                } catch {
                    // a broken image throws on draw; the bleed is decorative
                }
            }
        };

        const timers = [0, 500, 1500].map((ms) => window.setTimeout(draw, ms));

        const interval = window.setInterval(draw, REDRAW_MS);

        return () => {
            timers.forEach(window.clearTimeout);
            window.clearInterval(interval);
        };
    }, [sourceRef, rotated]);

    return (
        <canvas
            ref={ref}
            aria-hidden
            data-map-bleed
            className="map-bleed pointer-events-none absolute inset-0 h-full w-full"
        />
    );
});
