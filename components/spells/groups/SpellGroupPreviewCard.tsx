'use client';

import { useTranslations } from 'next-intl';

import { SpellGroupGlyph } from './SpellGroupGlyph';

import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';

export function SpellGroupPreviewCard({
    name,
    color,
    icon,
}: {
    name: string;
    color: string;
    icon: string | null;
}) {
    const t = useTranslations('spells.groupForm');

    return (
        <EntityPreviewCard
            heading={{
                name,
                title: name || '…',
                eyebrow: t('eyebrow'),
            }}
            portrait={{
                src: null,
                fallback: <SpellGroupGlyph color={color} icon={icon} />,
            }}
            footer={t('previewHint')}
        />
    );
}
