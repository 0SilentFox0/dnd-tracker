'use client';

import { useTranslations } from 'next-intl';
import { Swords, Target } from 'lucide-react';

import { SectionHeading } from '@/components/rich-page/profile/SectionHeading';
import { signed } from '@/lib/utils/common/format/format';
import type { UnitCardModel } from '@/lib/utils/units/view/card-model';

export function UnitActionsPanel({ card }: { card: UnitCardModel }) {
    const t = useTranslations('units.view.actions');

    const { actions, facts } = card;

    if (!actions.length) return null;

    return (
        <section className="space-y-3">
            <SectionHeading>{t('title')}</SectionHeading>
            {facts.multiattack && (
                <p className="text-base text-hud-muted">
                    {t('multiattack', { count: facts.multiattack })}
                </p>
            )}
            <ul className="space-y-3">
                {actions.map((a, i) => {
                    const Icon = a.kind === 'ranged' ? Target : Swords;

                    return (
                        <li key={i} className="min-w-0 space-y-0.5">
                            <p className="flex items-center gap-2 text-lg font-semibold text-hud-ink">
                                <Icon
                                    aria-hidden
                                    className="size-4 shrink-0 text-hud-muted"
                                />
                                <span className="min-w-0 break-words">{a.name}</span>
                            </p>
                            <p className="hud-num text-base break-words text-hud-muted">
                                {t(a.kind)}
                                {a.range ? ` · ${a.range}` : ''} ·{' '}
                                {t('entry', {
                                    toHit: signed(a.toHit),
                                    damage: a.damage,
                                    type: a.damageType,
                                })}
                            </p>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
