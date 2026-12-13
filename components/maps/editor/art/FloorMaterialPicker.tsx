'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { TileAssetImage } from '../TileAssetImage';
import { AnimatedBadge } from './AnimatedBadge';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { Button } from '@/components/ui/button';
import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import type { TileDefinition } from '@/lib/constants/tilesets/types';
import { useSearch } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/use-translator';

const CATEGORIES = ['all', 'textures', 'ground', 'walls'] as const;

type Category = (typeof CATEGORIES)[number];

const categoryOf = (tile: TileDefinition): Exclude<Category, 'all'> =>
    tile.assetUrl ? 'textures' : tile.layer === 'wallfill' ? 'walls' : 'ground';

const FLOORS = FLOOR_MATERIALS.flatMap((material) => {
    const tile = TILE_CATALOG.find((def) => def.id === material.code);

    return tile
        ? [
              {
                  code: material.code,
                  tile,
                  animated: !!material.animation,
                  category: categoryOf(tile),
              },
          ]
        : [];
});

export function FloorMaterialPicker({
    selected,
    onSelect,
}: {
    selected: number;
    onSelect: (code: number) => void;
}) {
    const t = useTranslations('maps.editor.tiles');

    const labels = useTranslator('tileLabels');

    const label = useCallback(
        (key: string) =>
            labels.has(key) ? labels(key) : key,
        [labels]
    );

    const [category, setCategory] = useState<Category>('all');

    const search = useSearch(
        FLOORS,
        useCallback((floor) => [label(floor.tile.key)], [label]),
        0
    );

    const items = search.items.filter(
        (floor) => category === 'all' || floor.category === category
    );

    return (
        <div className="space-y-2">
            <SearchInput
                label={t('search')}
                placeholder={t('search')}
                value={search.query.value}
                onChange={search.query.set}
            />
            <div className="flex flex-wrap gap-1">
                {CATEGORIES.map((value) => (
                    <Button
                        key={value}
                        type="button"
                        size="sm"
                        aria-pressed={category === value}
                        variant={category === value ? 'default' : 'outline'}
                        onClick={() => setCategory(value)}
                    >
                        {t(`category.${value}`)}
                    </Button>
                ))}
            </div>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {items.map(({ code, tile, animated }) => (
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
            {items.length === 0 && (
                <p className="rounded-lg border border-dashed border-hud-rule p-3 text-center text-xs text-hud-muted">
                    {t('noResults')}
                </p>
            )}
        </div>
    );
}
