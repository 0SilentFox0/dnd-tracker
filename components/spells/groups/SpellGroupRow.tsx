'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { SpellGroupGlyph } from './SpellGroupGlyph';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { Button } from '@/components/ui/button';
import type { SpellGroup } from '@/types/content/spells';

export function SpellGroupRow({
    group,
    campaignId,
}: {
    group: SpellGroup;
    campaignId: string;
}) {
    const t = useTranslations('common.actions');

    return (
        <CatalogRow
            icon={
                <CatalogMedallion
                    name={group.name}
                    fallback={
                        <SpellGroupGlyph
                            color={group.color}
                            icon={group.icon}
                        />
                    }
                />
            }
            title={group.name}
            slots={{
                action: (
                    <Button variant="outline" size="sm" asChild>
                        <Link
                            href={`/campaigns/${campaignId}/dm/spell-groups/${group.id}`}
                        >
                            {t('edit')}
                        </Link>
                    </Button>
                ),
            }}
        />
    );
}
