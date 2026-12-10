'use client';

import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';

import type { DiceEngine } from './engine';

import { FX_LOAD_TIMEOUT_MS } from '@/components/fx/runtime/play';
import type { DiceThrowSpec } from '@/lib/utils/battle/fx/dice';
import type { DiceStyle } from '@/types/dice-style';

export interface DiceStageHandle {
    play(spec: DiceThrowSpec): Promise<void>;
    cancel(): void;
    preload(styles: readonly DiceStyle[]): void;
}

export const sceneLoader = { load: () => import('./scene') };

export const DiceStage = forwardRef<
    DiceStageHandle,
    { overlay?: boolean; contained?: boolean }
>(function DiceStage({ overlay = false, contained = false }, ref) {
        const [mounted, setMounted] = useState(false);

        useEffect(() => setMounted(true), []);

        const host = useRef<HTMLDivElement>(null);

        const engine = useRef<Promise<DiceEngine | null> | null>(null);

        const runs = useRef(0);

        const queued = useRef<string[]>([]);

        useImperativeHandle(ref, () => {
            const load = async (): Promise<DiceEngine | null> => {
                let scene: Awaited<ReturnType<typeof sceneLoader.load>>;

                try {
                    scene = await sceneLoader.load();
                } catch (e) {
                    console.warn('dice stage', e);
                    engine.current = null;

                    return null;
                }

                try {
                    const created = host.current
                        ? await scene.createThreeDice(host.current, contained)
                        : null;

                    if (created && queued.current.length) {
                        created.preload(queued.current);
                        queued.current = [];
                    }

                    return created;
                } catch (e) {
                    console.warn('dice stage', e);

                    return null;
                }
            };

            const ensure = () => (engine.current ??= load());

            return {
                async play(spec) {
                    const run = ++runs.current;

                    let timer = 0;

                    const timeout = new Promise<'timeout'>((resolve) => {
                        timer = window.setTimeout(
                            () => resolve('timeout'),
                            FX_LOAD_TIMEOUT_MS
                        );
                    });

                    const e = await Promise.race([ensure(), timeout]).finally(
                        () => window.clearTimeout(timer)
                    );

                    if (e && e !== 'timeout' && run === runs.current)
                        await e.roll(spec);
                },
                cancel() {
                    runs.current++;
                    void engine.current?.then((e) => e?.cancel());
                },
                preload(styles) {
                    const urls = [
                        ...new Set(
                            styles.flatMap((s) => (s.imageUrl ? [s.imageUrl] : []))
                        ),
                    ];

                    if (!urls.length) return;

                    if (engine.current) void engine.current.then((e) => e?.preload(urls));
                    else queued.current = [...new Set([...queued.current, ...urls])];
                },
            };
        }, [contained]);

        useEffect(
            () => () => {
                runs.current++;

                const pending = engine.current;

                engine.current = null;
                void pending?.then((e) => e?.dispose());
            },
            []
        );

        const layer = (
            <div
                ref={host}
                className={
                    contained
                        ? 'fx-dice-layer fx-dice-contained'
                        : 'fx-dice-layer fixed'
                }
                style={overlay ? { zIndex: 70 } : undefined}
                aria-hidden
            />
        );

        // inside a transformed dialog `fixed` shrinks to the dialog box; portal to body
        if (!overlay) return layer;

        return mounted ? createPortal(layer, document.body) : null;
    }
);
