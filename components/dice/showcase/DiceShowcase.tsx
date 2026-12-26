'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import type { Showcase } from './showcase';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import type { DiceStyle } from '@/types/media/dice-style';

export interface DiceShowcaseHandle {
    setStyle(style: DiceStyle): void;
    roll(): void;
    preload(styles: readonly DiceStyle[]): void;
}

export const DiceShowcase = forwardRef<DiceShowcaseHandle>(
    function DiceShowcase(_props, ref) {
        const host = useRef<HTMLDivElement>(null);

        const engine = useRef<Showcase | null>(null);

        const style = useRef<DiceStyle>(CLASSIC_DICE_STYLE);

        const rollQueued = useRef(false);

        useImperativeHandle(ref, () => ({
            setStyle(next) {
                style.current = next;
                engine.current?.setStyle(next);
            },
            roll() {
                if (engine.current) engine.current.roll();
                else rollQueued.current = true;
            },
            preload(styles) {
                const urls = styles.flatMap((s) =>
                    s.imageUrl ? [s.imageUrl] : []
                );

                engine.current?.preload(urls);
            },
        }), []);

        useEffect(() => {
            const el = host.current;

            if (!el) return;

            let disposed = false;

            let io: IntersectionObserver | null = null;

            let visible = true;

            const onVisibility = () => engine.current?.setActive(visible && !document.hidden);

            void import('./showcase')
                .then(({ createShowcase }) => {
                    if (disposed) return;

                    engine.current = createShowcase(el, {
                        style: style.current,
                        reducedMotion: window.matchMedia(
                            '(prefers-reduced-motion: reduce)'
                        ).matches,
                    });
                    engine.current.setActive(visible && !document.hidden);

                    if (rollQueued.current) {
                        rollQueued.current = false;
                        engine.current.roll();
                    }
                })
                .catch((e) => console.warn('dice showcase', e));

            io = new IntersectionObserver((entries) => {
                visible = entries.some((e) => e.isIntersecting);
                onVisibility();
            });
            io.observe(el);
            document.addEventListener('visibilitychange', onVisibility);

            return () => {
                disposed = true;
                io?.disconnect();
                document.removeEventListener('visibilitychange', onVisibility);
                engine.current?.dispose();
                engine.current = null;
            };
        }, []);

        return <div ref={host} className="absolute inset-0" aria-hidden />;
    }
);
