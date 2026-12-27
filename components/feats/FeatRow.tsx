'use client';

import { useTranslations } from 'next-intl';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import {
    CatalogDeleteMenu,
    CatalogEditLink,
} from '@/components/common/catalog/CatalogRowActions';
import { ChoicePills } from '@/components/feats/ChoicePills';
import { HudPill } from '@/components/hud/page';
import { useCanEditContent } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { summarizeChoices } from '@/lib/utils/choices/summary';
import { stripMarks } from '@/lib/utils/text/bold';
import type { FeatEntry } from '@/types/content/feats';

export function FeatRow({
    feat,
    campaignId,
    onDelete,
    leaving,
}: {
    feat: FeatEntry;
    campaignId: string;
    onDelete?: (featId: string) => void;
    leaving?: boolean;
}) {
    const t = useTranslations('feats');

    const tr = useTranslator();

    const writable = useCanEditContent();

    const choices = summarizeChoices(feat.choices);

    const href = `/campaigns/${campaignId}/dm/feats/${feat.id}`;

    return (
        <CatalogRow
            leaving={leaving}
            icon={<CatalogMedallion src={feat.icon} name={feat.name} />}
            title={feat.name}
            eyebrow={tr(`feats.types.${feat.type}`)}
            description={stripMarks(feat.description ?? '') || undefined}
            slots={{
                details: (
                    <div className="flex flex-wrap gap-2 pt-1">
                        {feat.prerequisite.level && (
                            <HudPill>
                                {t('card.level', {
                                    level: feat.prerequisite.level,
                                })}
                            </HudPill>
                        )}
                        {feat.repeatable && (
                            <HudPill>{t('card.repeatable')}</HudPill>
                        )}
                        <ChoicePills summary={choices} ns="feats" />
                    </div>
                ),
                aside: writable && onDelete && (
                    <CatalogDeleteMenu onDelete={() => onDelete(feat.id)} />
                ),
                action: <CatalogEditLink href={href} />,
            }}
        />
    );
}
