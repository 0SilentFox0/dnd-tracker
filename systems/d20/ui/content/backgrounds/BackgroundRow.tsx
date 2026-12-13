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
import type { BackgroundData } from '@/types/backgrounds';

export function BackgroundRow({
    background,
    campaignId,
    onDelete,
}: {
    background: BackgroundData;
    campaignId: string;
    onDelete?: (backgroundId: string) => void;
}) {
    const t = useTranslations('backgrounds');

    const tc = useTranslations('common.actions');

    const writable = useCanEditContent();

    const choices = summarizeChoices(background.choices);

    const href = `/campaigns/${campaignId}/dm/backgrounds/${background.id}`;

    return (
        <CatalogRow
            icon={
                <CatalogMedallion
                    src={background.icon}
                    name={background.name}
                />
            }
            title={background.name}
            description={background.description || undefined}
            slots={{
                details: choices.items.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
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
                                onSelect: () => onDelete(background.id),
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
