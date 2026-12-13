'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Edit, Trash2 } from 'lucide-react';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import { summarizeChoices } from '@/lib/utils/choices/summary';
import type { FeatData } from '@/types/choices';

export function FeatRow({
    feat,
    campaignId,
    onDelete,
}: {
    feat: FeatData;
    campaignId: string;
    onDelete?: (featId: string) => void;
}) {
    const t = useTranslations('feats');

    const tc = useTranslations('common.actions');

    const writable = useCanEditContent();

    const choices = summarizeChoices(feat.choices);

    const href = `/campaigns/${campaignId}/dm/feats/${feat.id}`;

    return (
        <CatalogRow
            icon={<CatalogMedallion src={feat.icon} name={feat.name} />}
            title={feat.name}
            eyebrow={t(`types.${feat.type}`)}
            description={feat.description || undefined}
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
                ),
                aside: writable && onDelete && (
                    <ActionsMenu
                        triggerSize="sm"
                        triggerClassName="h-8 w-8 p-0"
                        actions={[
                            { label: tc('edit'), icon: Edit, href },
                            {
                                label: tc('delete'),
                                icon: Trash2,
                                onSelect: () => onDelete(feat.id),
                                destructive: true,
                            },
                        ]}
                    />
                ),
                action: writable && (
                    <Button variant="outline" size="sm" asChild>
                        <Link href={href}>{tc('edit')}</Link>
                    </Button>
                ),
            }}
        />
    );
}
