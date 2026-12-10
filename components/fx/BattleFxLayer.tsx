'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import '@/components/fx/fx.css';
import { DiceStage, type DiceStageHandle } from '@/components/dice/DiceStage';
import { preloadAnimation } from '@/components/fx/animations';
import { FX_LOAD_TIMEOUT_MS, playFx } from '@/components/fx/runtime/play';
import { cancelLayer } from '@/components/fx/runtime/stage';
import { useFxBadgeLabels } from '@/components/fx/use-badge-labels';
import {
    fireFxImpact,
    useBattleFxQueue,
    useDiceStyleResolver,
    useFxEnabled,
} from '@/lib/hooks/battle';
import {
    ARCHETYPE_FX,
    type FxSpec,
    MAX_FX_MS,
    type SystemFx,
} from '@/lib/utils/battle/fx';
import { DICE_TOTAL_MS } from '@/lib/utils/battle/fx/dice';

const DICE_BUDGET_MS = FX_LOAD_TIMEOUT_MS + DICE_TOTAL_MS + 300;

const NO_IMPACT = new Set(['dice', 'death']);

function impactStarter(spec: FxSpec): (() => void) | undefined {
    const { actionId } = spec;

    if (!actionId || NO_IMPACT.has(spec.archetype)) return;

    return () => {
        window.setTimeout(
            () => fireFxImpact(actionId),
            ARCHETYPE_FX[spec.archetype].impactMs
        );
    };
}

function withTimeout(run: Promise<void>, ms: number, onTimeout: () => void) {
    let timer = 0;

    const timeout = new Promise<void>((resolve) => {
        timer = window.setTimeout(() => {
            onTimeout();
            resolve();
        }, ms);
    });

    return Promise.race([run, timeout]).finally(() =>
        window.clearTimeout(timer)
    );
}

export function BattleFxLayer({ fx }: { fx?: SystemFx }) {
    const layer = useRef<HTMLDivElement>(null);

    const dice = useRef<DiceStageHandle>(null);

    const { enabled } = useFxEnabled();

    const { styled: styledNow, styles } = useDiceStyleResolver();

    const styled = useEffectEvent(styledNow);

    const labels = useFxBadgeLabels(fx);

    const { current, queue, done, active } = useBattleFxQueue(enabled, fx);

    useEffect(() => dice.current?.preload(styles), [styles]);

    // Signatures load the moment they are queued, so they are ready by their turn.
    useEffect(() => {
        for (const spec of queue)
            if (spec.archetype !== 'dice') preloadAnimation(spec.archetype);
    }, [queue]);

    // Hidden tab, FX off or unmount: drop the running animation, so nothing stale resumes later.
    useEffect(() => {
        const el = layer.current;

        const stage = dice.current;

        if (!active || !el) return;

        return () => {
            cancelLayer(el);
            stage?.cancel();
        };
    }, [active]);

    useEffect(() => {
        const el = layer.current;

        if (!current || !el) return;

        let finished = false;

        let cancelled = false;

        const finish = () => {
            if (finished || cancelled) return;

            finished = true;
            done(current.key);
        };

        const play = () => {
            if (current.archetype !== 'dice')
                return playFx(
                    el,
                    current,
                    document,
                    FX_LOAD_TIMEOUT_MS,
                    impactStarter(current),
                    labels
                );

            if (!current.dice) return;

            return withTimeout(
                dice.current?.play(styled(current.dice, current.actorId)) ??
                    Promise.resolve(),
                DICE_BUDGET_MS,
                () => dice.current?.cancel()
            );
        };

        // The stuck animation is cancelled, or it would keep drawing over the next one on the same stage.
        const guard = window.setTimeout(
            () => {
                cancelLayer(el);
                dice.current?.cancel();
                finish();
            },
            (current.archetype === 'dice' ? DICE_BUDGET_MS + 300 : MAX_FX_MS) +
                FX_LOAD_TIMEOUT_MS
        );

        // async so done() never runs synchronously inside the effect
        Promise.resolve()
            .then(() => (cancelled ? undefined : play()))
            .catch((e: unknown) => console.warn('battle fx', e))
            .finally(() => {
                window.clearTimeout(guard);

                if (
                    !cancelled &&
                    current.actionId &&
                    !NO_IMPACT.has(current.archetype)
                )
                    fireFxImpact(current.actionId);

                finish();
            });

        // StrictMode's discarded pass must not start a second run on the same stage.
        return () => {
            cancelled = true;
            window.clearTimeout(guard);
        };
    }, [current, done, labels]);

    return (
        <>
            {/* "fixed" bypasses .battle-hud > :not(.fixed) { position: relative }, otherwise the layer sits under the screen */}
            <div ref={layer} className="fx-layer fixed" aria-hidden />
            <DiceStage ref={dice} />
        </>
    );
}
