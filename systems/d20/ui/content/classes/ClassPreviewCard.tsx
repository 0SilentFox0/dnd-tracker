'use client';

import { useTranslations } from 'next-intl';
import { GraduationCap } from 'lucide-react';

import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { classSummaryText } from '@/systems/d20/rules/classes/reference/reference';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import type { ClassForReference } from '@/types/content/info-reference';

export function ClassPreviewCard({
    data,
    preview,
}: {
    data: Pick<ClassFormData, 'caster' | 'hitDie'>;
    preview: ClassForReference;
}) {
    const t = useTranslations();

    const translate = useTranslator();

    const summary = preview.summary.map((line) =>
        classSummaryText(translate, line)
    );

    return (
        <EntityPreviewCard
            portrait={{
                src: preview.icon,
                fallback: <GraduationCap className="size-8" />,
            }}
            heading={{
                name: preview.name,
                title: preview.name || '…',
                eyebrow: t(`classes.casters.${data.caster}`),
                badge: <HudPill tone="meta">d{data.hitDie}</HudPill>,
            }}
            footer={[
                t('classes.preview.features', {
                    count: preview.features.length,
                }),
                t('classes.card.subclasses', {
                    count: preview.subclasses.length,
                }),
            ].join(' · ')}
        >
            {summary.length > 0 && (
                <ul className="list-inside list-disc space-y-0.5 text-sm text-hud-ink/90">
                    {summary.map((line, index) => (
                        <li key={`${index}-${line}`}>{line}</li>
                    ))}
                </ul>
            )}
        </EntityPreviewCard>
    );
}
