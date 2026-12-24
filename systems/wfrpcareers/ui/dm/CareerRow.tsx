'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { LevelTrack } from '@/components/common/catalog/LevelTrack';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import type { CareerData } from '@/systems/wfrp/rules/careers/types';

export function CareerRow({
    career,
    onOpen,
    onDelete,
}: {
    career: CareerData;
    onOpen(): void;
    onDelete(): void;
}) {
    const tc = useTranslations('common.actions');

    const writable = useCanEditContent();

    return (
        <CatalogRow
            icon={<CatalogMedallion src={career.icon} name={career.name} />}
            title={career.name}
            eyebrow={career.class ?? undefined}
            slots={{
                details: (
                    <LevelTrack
                        levels={career.tiers.map((tier, i) => ({
                            key: String(i),
                            label: tier.name,
                        }))}
                    />
                ),
                aside: writable && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={tc('delete')}
                        onClick={onDelete}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                ),
                action: (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onOpen}
                    >
                        {writable ? tc('edit') : tc('open')}
                    </Button>
                ),
            }}
        />
    );
}
