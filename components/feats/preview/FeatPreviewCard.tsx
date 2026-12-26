'use client';

import { useTranslations } from 'next-intl';

import { BoldText } from '@/components/common/entity/BoldText';
import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { ChoicePills } from '@/components/feats/ChoicePills';
import { HudPill } from '@/components/hud/page';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { summarizeChoices } from '@/lib/utils/choices/summary';
import type { FeatEntry } from '@/types/content/feats';

export function FeatPreviewCard({ feat }: { feat: FeatEntry }) {
    const t = useTranslations('feats');

    const tr = useTranslator();

    const choices = summarizeChoices(feat.choices);

    const level = feat.prerequisite.level;

    const hasPills =
        Boolean(level) || feat.repeatable || choices.items.length > 0;

    return (
        <EntityPreviewCard
            heading={{
                name: feat.name ?? '',
                title: feat.name || '…',
                eyebrow: tr(`feats.types.${feat.type}`),
            }}
            portrait={{ src: feat.icon ?? null }}
        >
            {hasPills && (
                <div className="flex flex-wrap items-center gap-1.5">
                    {level && <HudPill>{t('card.level', { level })}</HudPill>}
                    {feat.repeatable && (
                        <HudPill>{t('card.repeatable')}</HudPill>
                    )}
                    <ChoicePills summary={choices} ns="feats" />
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
