'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { EnemyPicker } from './EnemyPicker';
import { SimulatorResult } from './SimulatorResult';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    type SimulationState,
    useRulesSimulation,
    useSimulationEnemies,
} from '@/lib/hooks/rules-simulation';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { RulesetPatch } from '@/lib/utils/rules';

export interface SimulatorDialogProps {
    campaignId: string;
    patch: RulesetPatch;
    hasHeroes: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/** Mounted only while open: closing it kills the worker and forgets the pack */
export function SimulatorDialog(props: SimulatorDialogProps) {
    return props.open ? <SimulatorSession {...props} /> : null;
}

function Status({ state }: { state: SimulationState }) {
    const t = useTranslator('rulesSimulator');

    const { phase, done, total } = state;

    if (phase === 'failed')
        return (
            <p role="alert" className="text-destructive">
                {state.error ?? t('failed')}
            </p>
        );

    if (phase === 'loading') return <p role="status">{t('loading')}</p>;

    if (phase === 'running')
        return (
            <div className="space-y-2">
                <p role="status" className="tabular-nums">
                    {t('progress', { done, total })}
                </p>
                <progress
                    className="h-1.5 w-full accent-primary"
                    value={done}
                    max={total}
                />
            </div>
        );

    return phase === 'idle' && state.pack ? (
        <p role="status">{t('stopped', { done, total })}</p>
    ) : null;
}

function SimulatorSession({
    campaignId,
    patch,
    hasHeroes,
    onOpenChange,
}: SimulatorDialogProps) {
    const t = useTranslator('rulesSimulator');

    const { state, run, stop } = useRulesSimulation(campaignId);

    const [picking, setPicking] = useState(false);

    const enemies = useSimulationEnemies(campaignId, picking);

    useEffect(() => {
        if (hasHeroes) run(patch, { from: 'auto' });
        // the first run of the opened window, later ones are asked for
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const busy = state.phase === 'loading' || state.phase === 'running';

    const { pack, report } = state;

    const footer = !hasHeroes ? undefined : busy ? (
        <Button type="button" variant="outline" onClick={stop}>
            {t('stop')}
        </Button>
    ) : (
        <Button
            type="button"
            disabled={!enemies.selection}
            onClick={() =>
                enemies.selection && run(patch, enemies.selection)
            }
        >
            {state.phase === 'idle' && !pack ? t('run') : t('rerun')}
        </Button>
    );

    return (
        <ResponsiveDialog
            open
            onOpenChange={onOpenChange}
            title={t('title')}
            footer={footer}
            size="lg"
            hud
        >
            {hasHeroes ? (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="min-w-0 text-hud-muted">
                            {pack && (
                                <>
                                    <p>
                                        {t('heroes', {
                                            names: pack.heroes
                                                .map((h) => h.name)
                                                .join(', '),
                                        })}
                                    </p>
                                    <p>
                                        {t('enemies', {
                                            names: pack.enemies
                                                .map((e) => t('enemy', e))
                                                .join(', '),
                                        })}
                                    </p>
                                </>
                            )}
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            aria-expanded={picking}
                            onClick={() => setPicking((v) => !v)}
                        >
                            {t('change')}
                        </Button>
                    </div>
                    {picking && !busy && <EnemyPicker enemies={enemies} />}
                    <Status state={state} />
                    {pack && report && state.phase === 'done' && (
                        <SimulatorResult report={report} heroes={pack.heroes} />
                    )}
                    <p className="text-sm text-hud-muted">{t('excluded')}</p>
                </div>
            ) : (
                <div className="space-y-3">
                    <p>{t('noHeroes')}</p>
                    <Button asChild variant="outline">
                        <Link
                            href={`/campaigns/${campaignId}/dm/characters/new`}
                        >
                            {t('createHero')}
                        </Link>
                    </Button>
                </div>
            )}
        </ResponsiveDialog>
    );
}
