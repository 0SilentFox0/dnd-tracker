'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { SpellFlowSteps } from './SpellFlowSteps';
import { SpellUpcastTable } from './SpellUpcastTable';

import { AbilityFlow } from '@/components/abilities/flow/AbilityFlow';
import { HudPanel } from '@/components/hud/page';
import type { SpellFlowModel } from '@/lib/utils/spells/flow-model';

function Column({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="min-w-0 space-y-3">
            <h3 className="hud-label">{title}</h3>
            {children}
        </div>
    );
}

function Branch({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="ds-inset min-w-0 space-y-2 rounded-lg p-3">
            <h4 className="text-sm text-hud-muted">{title}</h4>
            {children}
        </div>
    );
}

export function SpellFlowPanel({ flow }: { flow: SpellFlowModel }) {
    const t = useTranslations('spells.view.flow');

    const effects = flow.effects.map((effect, i) => (
        <AbilityFlow key={i} summary={effect.summary} variant="card" palette="page" />
    ));

    const { split } = flow;

    return (
        <HudPanel className="space-y-4">
            <h2 className="hud-sc text-xl text-hud-ink">{t('title')}</h2>
            {flow.mode === 'none' ? (
                <p className="text-sm text-hud-muted">{t('noRules')}</p>
            ) : (
                <div className="grid gap-5 lg:grid-cols-3">
                    <Column title={t('triggers')}>
                        <div className="min-w-0 break-words">
                            <AbilityFlow summary={flow.trigger} variant="card" palette="page" />
                        </div>
                    </Column>
                    <Column title={t('howItWorks')}>
                        <SpellFlowSteps steps={flow.steps} />
                    </Column>
                    <Column title={t('effect')}>
                        {split?.kind === 'save' && (
                            <>
                                <Branch title={t('saveSucceeds')}>
                                    <p className="text-sm text-hud-ink">
                                        {t(split.onSuccess)}
                                    </p>
                                </Branch>
                                <Branch title={t('saveFails')}>{effects}</Branch>
                            </>
                        )}
                        {split?.kind === 'attack' && (
                            <>
                                <Branch title={t('attackMisses')}>
                                    <p className="text-sm text-hud-ink">
                                        {t(split.halfOnMiss ? 'half' : 'none')}
                                    </p>
                                </Branch>
                                <Branch title={t('full')}>{effects}</Branch>
                            </>
                        )}
                        {!split && effects}
                        {flow.empty.length > 0 && (
                            <p className="text-sm text-hud-muted">
                                {t('empty', {
                                    categories: flow.empty
                                        .map((c) => t(`category.${c}`))
                                        .join(', '),
                                })}
                            </p>
                        )}
                        {flow.upcast && <SpellUpcastTable upcast={flow.upcast} />}
                    </Column>
                </div>
            )}
        </HudPanel>
    );
}
