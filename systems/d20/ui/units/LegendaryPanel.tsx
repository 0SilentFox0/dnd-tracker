'use client';

import { useTranslations } from 'next-intl';

import { AbilityFlow } from '@/components/abilities/flow/AbilityFlow';
import { HudPill } from '@/components/hud/page';
import { SectionHeading } from '@/components/rich-page/profile/SectionHeading';
import type { UnitPageModel } from '@/lib/utils/units/page-model';

export function LegendaryPanel({
    legendary,
}: {
    legendary: NonNullable<UnitPageModel['legendary']>;
}) {
    const t = useTranslations('units.view.legendary');

    return (
        <section className="space-y-3">
            <SectionHeading>{t('title')}</SectionHeading>
            <div className="flex flex-wrap gap-2">
                {legendary.actions > 0 && (
                    <HudPill tone="accent">
                        {t('actions', { count: legendary.actions })}
                    </HudPill>
                )}
                {legendary.resistances > 0 && (
                    <HudPill tone="accent">
                        {t('resistances', { count: legendary.resistances })}
                    </HudPill>
                )}
            </div>
            <ul className="space-y-3">
                {legendary.lines.map(line => (
                    <li key={line.id} className="min-w-0 space-y-1.5">
                        <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-hud-ink">
                            <span className="min-w-0 break-words">{line.name}</span>
                            {line.legendaryCost !== null && (
                                <HudPill tone="accent">
                                    {t('cost', { count: line.legendaryCost })}
                                </HudPill>
                            )}
                        </p>
                        <AbilityFlow
                            summary={line.summary}
                            variant="card"
                            palette="page"
                        />
                    </li>
                ))}
            </ul>
        </section>
    );
}
