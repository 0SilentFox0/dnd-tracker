'use client';

import { useTranslations } from 'next-intl';

import { LevelTrack } from '@/components/common/catalog/LevelTrack';
import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import type { CareerFormData } from '@/systems/wfrp/rules/careers/types';
import type { CharacteristicKey } from '@/systems/wfrp/rules/characteristics/constants';

export function CareerPreviewCard({ data }: { data: CareerFormData }) {
    const t = useTranslations('wfrpCareers.form');

    const tc = useTranslations('gameTerms.characteristics');

    const first = data.tiers[0];

    return (
        <EntityPreviewCard
            heading={{
                name: data.name,
                title: data.name || '…',
                eyebrow: data.class,
                badge: data.tiers.length > 0 && (
                    <HudPill tone="meta">
                        {t('previewTiers', { count: data.tiers.length })}
                    </HudPill>
                ),
            }}
            portrait={{ src: data.icon }}
            footer={
                first?.characteristics.length
                    ? first.characteristics
                          .map((k) => tc(`${k as CharacteristicKey}.label`))
                          .join(' · ')
                    : null
            }
        >
            <LevelTrack
                levels={data.tiers.map((tier, i) => ({
                    key: String(i),
                    label: tier.name || t('tier', { n: i + 1 }),
                }))}
            />
        </EntityPreviewCard>
    );
}
