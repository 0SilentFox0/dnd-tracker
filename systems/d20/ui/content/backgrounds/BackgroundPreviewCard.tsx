'use client';

import { useTranslations } from 'next-intl';
import { ScrollText } from 'lucide-react';

import { BoldText } from '@/components/common/entity/BoldText';
import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { ChoicePills } from '@/components/feats/ChoicePills';
import { summarizeChoices } from '@/lib/utils/systems-kit/hero';
import type { BackgroundFormData } from '@/systems/d20/types/backgrounds';

export function BackgroundPreviewCard({
    data,
    originName,
}: {
    data: BackgroundFormData;
    originName: string | null;
}) {
    const t = useTranslations('backgrounds');

    const tg = useTranslations('gameTerms');

    const choices = summarizeChoices(data.choices);

    return (
        <EntityPreviewCard
            portrait={{
                src: data.icon,
                fallback: <ScrollText className="size-8" />,
            }}
            heading={{
                name: data.name,
                title: data.name || '…',
                eyebrow: originName && t('card.origin', { name: originName }),
            }}
            footer={
                data.skillProficiencies.length > 0
                    ? data.skillProficiencies
                          .map((s) => tg(`dndSkills.${s}`))
                          .join(', ')
                    : undefined
            }
        >
            {data.description && (
                <p className="line-clamp-5 text-sm break-words text-hud-ink/90">
                    <BoldText text={data.description} />
                </p>
            )}
            {choices.items.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    <ChoicePills summary={choices} ns="backgrounds" />
                </div>
            )}
        </EntityPreviewCard>
    );
}
