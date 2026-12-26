'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { TileAssetImage } from '../TileAssetImage';
import { AnimatedBadge } from './AnimatedBadge';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { GroupedPalette } from '@/components/common/GroupedPalette';
import { Button } from '@/components/ui/button';
import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { TEXTURE_GROUPS, textureGroupOf } from '@/lib/constants/map-art/texture-groups';
import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import { useGroupedItems, useSearch } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const FLOORS = FLOOR_MATERIALS.flatMap((material) => {
    const tile = TILE_CATALOG.find((def) => def.id === material.code);

    return tile
        ? [
              {
                  code: material.code,
                  tile,
                  animated: !!material.animation,
                  group: textureGroupOf(tile),
              },
          ]
        : [];
});

const isWaterFloor = (floor: { group: string | null }): boolean => floor.group === 'water';

const WATER_FLOORS = FLOORS.filter(isWaterFloor);

const LAND_FLOORS = FLOORS.filter((floor) => !isWaterFloor(floor));

/** `water` lists only the water textures (the Water tab); the generic picker leaves them out. */
export function FloorMaterialPicker({
    selected,
    onSelect,
    water = false,
}: {
    selected: number;
    onSelect: (code: number) => void;
    water?: boolean;
}) {
    const t = useTranslations('maps.editor.tiles');

    const labels = useTranslator('tileLabels');

    const label = useCallback(
        (key: string) =>
            labels.has(key) ? labels(key) : key,
        [labels]
    );

    const search = useSearch(
        water ? WATER_FLOORS : LAND_FLOORS,
        useCallback((floor) => [label(floor.tile.key)], [label]),
        0
    );

    const sections = useGroupedItems({
        items: search.items,
        order: TEXTURE_GROUPS,
        groupOf: (floor) => floor.group,
        isSelected: (floor) => floor.code === selected,
        searching: search.isActive,
    });

    return (
        <div className="space-y-2">
            <SearchInput
                label={t('search')}
                placeholder={t('search')}
                value={search.query.value}
                onChange={search.query.set}
            />
            <GroupedPalette
                sections={sections}
                labelOf={(id) => t(`group.${id}`)}
                renderItems={(floors) => (
                    <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                        {floors.map(({ code, tile, animated }) => (
                            <Button
                                key={code}
                                type="button"
                                size="sm"
                                aria-pressed={selected === code}
                                aria-label={label(tile.key)}
                                title={label(tile.key)}
                                className="h-auto min-w-0 flex-col gap-1 px-1 py-1.5 text-center whitespace-normal"
                                variant={selected === code ? 'default' : 'outline'}
                                onClick={() => onSelect(code)}
                            >
                                <span className="relative flex h-12 w-full items-center justify-center overflow-hidden rounded-sm bg-black/30 p-1">
                                    <TileAssetImage
                                        tile={tile}
                                        alt=""
                                        className="max-h-full max-w-full object-contain"
                                    />
                                    {animated && <AnimatedBadge />}
                                </span>
                                <span className="line-clamp-2 w-full text-xs leading-tight">
                                    {label(tile.key)}
                                </span>
                            </Button>
                        ))}
                    </div>
                )}
            />
            {sections.length === 0 && (
                <p className="rounded-lg border border-dashed border-hud-rule p-3 text-center text-xs text-hud-muted">
                    {t('noResults')}
                </p>
            )}
        </div>
    );
}
