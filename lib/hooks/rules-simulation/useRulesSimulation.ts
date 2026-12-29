'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { simulateRules } from '@/lib/api/rules';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import type { SimulationRequest } from '@/lib/schemas/campaign/rules-simulation';
import type { SimPack, SimReport } from '@/lib/utils/battle/simulation/types';
import type { RulesetPatch } from '@/lib/utils/rules';
import { startSimulation } from '@/lib/workers/battle-sim-client';

export interface SimulationState {
    phase: 'idle' | 'loading' | 'running' | 'done' | 'failed';
    done: number;
    total: number;
    pack?: SimPack;
    report?: SimReport;
    /** What the server said; a failure of the battles has no text of its own */
    error?: string;
}

const IDLE: SimulationState = { phase: 'idle', done: 0, total: 0 };

export function useRulesSimulation(campaignId: string) {
    const [state, setState] = useState<SimulationState>(IDLE);

    // an answer of an earlier run is dropped by its number
    const current = useRef(0);

    const kill = useRef<() => SimReport | null>(undefined);

    const cache = useRef<{ key: string; pack: SimPack; seed: number }>(
        undefined
    );

    /** Kills the run and hands back what it had played */
    const halt = useCallback(() => {
        current.current += 1;

        const report = kill.current?.() ?? null;

        kill.current = undefined;

        return report;
    }, []);

    // leaving draws nothing
    useEffect(() => () => void halt(), [halt]);

    const stop = useCallback(() => {
        const report = halt();

        setState((s) => {
            if (s.phase !== 'loading' && s.phase !== 'running') return s;

            return report
                ? { ...s, phase: 'done', report }
                : { ...s, phase: 'idle' };
        });
    }, [halt]);

    const run = useCallback(
        (patch: RulesetPatch, enemies: SimulationRequest['enemies']) => {
            halt();

            const own = current.current;

            const live = () => own === current.current;

            const play = async () => {
                const key = JSON.stringify([patch, enemies]);

                let hit =
                    cache.current?.key === key ? cache.current : undefined;

                if (hit) {
                    hit.seed += SIM_LIMITS.runs;
                } else {
                    setState({ ...IDLE, phase: 'loading' });

                    try {
                        const pack = await simulateRules(campaignId, {
                            rules: patch,
                            enemies,
                        });

                        if (!live()) return;

                        hit = cache.current = { key, pack, seed: 1 };
                    } catch (error) {
                        if (live())
                            setState({
                                ...IDLE,
                                phase: 'failed',
                                error:
                                    error instanceof Error
                                        ? error.message
                                        : undefined,
                            });

                        return;
                    }
                }

                const { pack, seed } = hit;

                setState({
                    phase: 'running',
                    done: 0,
                    total: SIM_LIMITS.runs * (pack.draft ? 2 : 1),
                    pack,
                });

                try {
                    const simulation = startSimulation(pack, seed, {
                        progress: (done, total) => {
                            if (live())
                                setState((s) => ({ ...s, done, total }));
                        },
                    });

                    kill.current = simulation.stop;

                    const report = await simulation.result;

                    if (live())
                        setState((s) => ({ ...s, phase: 'done', report }));
                } catch {
                    if (live()) setState((s) => ({ ...s, phase: 'failed' }));
                }
            };

            void play();
        },
        [campaignId, halt]
    );

    return { state, run, stop };
}
