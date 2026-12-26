'use client';

import { useTranslations } from 'next-intl';

import { AbilityFlowList } from '@/components/abilities/flow/AbilityFlow';
import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import {
    ARTIFACT_RARITY_VALUES,
    ARTIFACT_SLOT_VALUES,
    type ArtifactRarity,
    type ArtifactSlot,
} from '@/lib/constants/content/artifacts';
import type { ArtifactForReference } from '@/types/content/info-reference';

export function ArtifactPreviewCard({ item }: { item: ArtifactForReference }) {
    const t = useTranslations('artifacts');

    const rarity =
        item.rarity &&
        (ARTIFACT_RARITY_VALUES as readonly string[]).includes(item.rarity)
            ? t(`rarity.${item.rarity as ArtifactRarity}`)
            : item.rarity;

    const slot = (ARTIFACT_SLOT_VALUES as readonly string[]).includes(item.slot)
        ? t(`slots.${item.slot as ArtifactSlot}`)
        : null;

    return (
        <EntityPreviewCard
            heading={{
                name: item.name,
                title: item.name || '…',
                eyebrow: slot,
                badge: rarity ? <HudPill tone="meta">{rarity}</HudPill> : null,
            }}
            portrait={{ src: item.icon }}
            footer={item.setName ? t('card.set', { name: item.setName }) : null}
        >
            {item.description && (
                <p className="line-clamp-5 text-sm break-words text-hud-ink/90">
                    {item.description}
                </p>
            )}
            {item.effects.length > 0 && (
                <AbilityFlowList lines={item.effects} />
            )}
        </EntityPreviewCard>
    );
}
