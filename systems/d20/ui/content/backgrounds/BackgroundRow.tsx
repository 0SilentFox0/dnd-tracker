'use client';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import {
    CatalogDeleteMenu,
    CatalogEditLink,
} from '@/components/common/catalog/CatalogRowActions';
import { ChoicePills } from '@/components/feats/ChoicePills';
import { useCanEditContent } from '@/lib/hooks/common';
import { summarizeChoices } from '@/lib/utils/systems-kit/hero';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';

export function BackgroundRow({
    background,
    campaignId,
    onDelete,
}: {
    background: BackgroundData;
    campaignId: string;
    onDelete?: (backgroundId: string) => void;
}) {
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
                        <ChoicePills summary={choices} ns="backgrounds" />
                    </div>
                ),
                aside: writable && onDelete && (
                    <CatalogDeleteMenu
                        onDelete={() => onDelete(background.id)}
                    />
                ),
                action: <CatalogEditLink href={href} />,
            }}
        />
    );
}
