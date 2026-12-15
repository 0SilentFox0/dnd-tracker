'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { AbilityFlowList } from '@/components/abilities/flow/AbilityFlow';
import { useItemSetLabel } from '@/components/artifacts/ArtifactCard';
import { ArtifactDeleteButton } from '@/components/artifacts/ArtifactDeleteButton';
import { ArtifactSlotSelect } from '@/components/artifacts/ArtifactSlotSelect';
import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import {
    ARTIFACT_RARITY_VALUES,
    type ArtifactRarity,
    type ArtifactSlot,
} from '@/lib/constants/artifacts';
import { useCanEditContent } from '@/lib/hooks/common';
import type { ArtifactCardData } from '@/types/artifacts';

export function ArtifactRow({
    campaignId,
    artifact,
}: {
    campaignId: string;
    artifact: ArtifactCardData;
}) {
    const t = useTranslations('artifacts');

    const tc = useTranslations('common.actions');

    const [leaving, setLeaving] = useState(false);

    const setLabel = useItemSetLabel(artifact);

    const writable = useCanEditContent();

    const rarity = artifact.rarity;

    const rarityLabel =
        rarity &&
        ((ARTIFACT_RARITY_VALUES as readonly string[]).includes(rarity)
            ? t(`rarity.${rarity as ArtifactRarity}`)
            : rarity);

    const kindLabel = artifact.itemKind
        ? artifact.itemKind === 'property'
            ? t('card.kindProperty')
            : t('card.kindGear')
        : undefined;

    return (
        <CatalogRow
            leaving={leaving}
            icon={<CatalogMedallion src={artifact.icon} name={artifact.name} />}
            title={artifact.name}
            eyebrow={setLabel}
            description={artifact.description || undefined}
            slots={{
                details: (
                    <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                            {rarityLabel && <HudPill>{rarityLabel}</HudPill>}
                            {kindLabel && <HudPill>{kindLabel}</HudPill>}
                            {writable ? (
                                <ArtifactSlotSelect
                                    campaignId={campaignId}
                                    artifact={artifact}
                                />
                            ) : (
                                <HudPill>
                                    {t(
                                        `slots.${artifact.slot as ArtifactSlot}`
                                    )}
                                </HudPill>
                            )}
                        </div>
                        {artifact.abilitySummary.length > 0 && (
                            <AbilityFlowList lines={artifact.abilitySummary} />
                        )}
                    </div>
                ),
                aside: writable && (
                    <ArtifactDeleteButton
                        campaignId={campaignId}
                        artifactId={artifact.id}
                        onLeavingChange={setLeaving}
                    />
                ),
                action: (
                    <Button variant="outline" size="sm" asChild>
                        <Link
                            href={`/campaigns/${campaignId}/dm/artifacts/${artifact.id}`}
                        >
                            {writable ? tc('edit') : tc('open')}
                        </Link>
                    </Button>
                ),
            }}
        />
    );
}
