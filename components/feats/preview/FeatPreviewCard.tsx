'use client';

import { useTranslations } from 'next-intl';

import { BoldText } from '@/components/common/entity/BoldText';
import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import { summarizeChoices } from '@/lib/utils/choices/summary';
import type { FeatData } from '@/types/choices';

export function FeatPreviewCard({ feat }: { feat: FeatData }) {
    const t = useTranslations('feats');

    const choices = summarizeChoices(feat.choices);

    const level = feat.prerequisite.level;

    const hasPills =
        Boolean(level) || feat.repeatable || choices.items.length > 0;

    return (
        <EntityPreviewCard
            heading={{
                name: feat.name ?? '',
                title: feat.name || '…',
                eyebrow: t(`types.${feat.type}`),
            }}
            portrait={{ src: feat.icon ?? null }}
        >
            {hasPills && (
                <div className="flex flex-wrap items-center gap-1.5">
                    {level && <HudPill>{t('card.level', { level })}</HudPill>}
                    {feat.repeatable && (
                        <HudPill>{t('card.repeatable')}</HudPill>
                    )}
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
            {feat.description && (
                <p className="line-clamp-5 text-sm break-words text-hud-ink/90">
                    <BoldText text={feat.description} />
                </p>
            )}
        </EntityPreviewCard>
    );
}
