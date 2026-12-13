'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import type { GameClassData } from '@/types/classes';

interface ClassRowProps {
    gameClass: GameClassData;
    campaignId: string;
    onDelete?: (classId: string) => void;
}

export function ClassRow({ gameClass, campaignId, onDelete }: ClassRowProps) {
    const t = useTranslations();

    const writable = useCanEditContent();

    return (
        <CatalogRow
            icon={
                <CatalogMedallion src={gameClass.icon} name={gameClass.name} />
            }
            title={gameClass.name}
            eyebrow={t(`classes.casters.${gameClass.caster}`)}
            slots={{
                details: (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <HudPill>d{gameClass.hitDie}</HudPill>
                        <HudPill>
                            {t('classes.card.subclasses', {
                                count: gameClass.subclasses.length,
                            })}
                        </HudPill>
                        {gameClass.subclasses.map((s) => (
                            <span
                                key={s.id}
                                title={s.name}
                                className="inline-flex items-center gap-1 text-xs text-hud-ink/80"
                            >
                                <EntityIcon
                                    src={s.icon}
                                    name={s.name}
                                    size={24}
                                    alt={s.name}
                                    className="size-6 rounded-sm text-xs"
                                />
                                <span>{s.name}</span>
                            </span>
                        ))}
                    </div>
                ),
                aside: writable && (
                    <ActionsMenu
                        triggerSize="sm"
                        triggerClassName="h-8 w-8 p-0"
                        label={t('common.actions.more')}
                        actions={[
                            {
                                label: t('common.actions.delete'),
                                icon: Trash2,
                                onSelect: () => onDelete?.(gameClass.id),
                                destructive: true,
                            },
                        ]}
                    />
                ),
                action: (
                    <Button variant="outline" size="sm" asChild>
                        <Link
                            href={`/campaigns/${campaignId}/dm/classes/${gameClass.id}`}
                        >
                            {t(
                                writable
                                    ? 'common.actions.edit'
                                    : 'common.actions.open'
                            )}
                        </Link>
                    </Button>
                ),
            }}
        />
    );
}
