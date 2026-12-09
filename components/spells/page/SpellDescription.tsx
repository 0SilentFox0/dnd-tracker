'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { HudPanel } from '@/components/hud/page';
import { ScenarioRichText } from '@/components/scenario';
import { markdownToDoc } from '@/lib/utils/scenario/markdown';
import { splitHigherLevels } from '@/lib/utils/spells/card-model';
import { spellDescriptionBody } from '@/lib/utils/spells/description-body';

export function SpellDescription({
    description,
    campaignId,
}: {
    description: string;
    campaignId: string;
}) {
    const t = useTranslations('spells.view');

    const parts = useMemo(
        () => splitHigherLevels(spellDescriptionBody(description)),
        [description]
    );

    const main = useMemo(() => markdownToDoc(parts.main), [parts.main]);

    const higher = useMemo(
        () => (parts.higher ? markdownToDoc(parts.higher) : null),
        [parts.higher]
    );

    if (!description.trim()) return null;

    return (
        <HudPanel className="space-y-4">
            <h2 className="hud-sc text-xl text-hud-ink">{t('description')}</h2>
            <div className="space-y-2 break-words text-hud-ink/90">
                <ScenarioRichText doc={main} campaignId={campaignId} />
            </div>
            {higher && (
                <div className="ds-inset space-y-2 rounded-lg p-3">
                    <h3 className="hud-label">{t('higherLevels')}</h3>
                    <div className="break-words text-hud-ink/90">
                        <ScenarioRichText doc={higher} campaignId={campaignId} />
                    </div>
                </div>
            )}
        </HudPanel>
    );
}
