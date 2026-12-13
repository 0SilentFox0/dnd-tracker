'use client';

import { useTranslations } from 'next-intl';
import { ScrollText } from 'lucide-react';

import { BoldText } from '@/components/common/entity/BoldText';
import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import { summarizeChoices } from '@/lib/utils/choices/summary';
import type { BackgroundFormData } from '@/types/backgrounds';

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
                    {choices.items.map((choice) => (
                        <HudPill key={choice.id}>
                            {choice.count > 1
                                ? t('card.choice', {
                                      label: choice.label,
                                      count: choice.count,
                                  })
                                : choice.label}
                        </HudPill>
                    ))}
                    {choices.more > 0 && (
                        <HudPill>
                            {t('card.choicesMore', { count: choices.more })}
                        </HudPill>
                    )}
                </div>
            )}
        </EntityPreviewCard>
    );
}
