'use client';

import { GroupedPalette } from '@/components/common/GroupedPalette';
import { AnimatedBadge } from '@/components/maps/editor/art/AnimatedBadge';
import { TileAssetImage } from '@/components/maps/editor/TileAssetImage';
import { Button } from '@/components/ui/button';
import { FLOOR_MATERIALS, WALL_MATERIALS } from '@/lib/constants/map-art/materials';
import { TEXTURE_GROUPS, type TextureGroupId, textureGroupOf } from '@/lib/constants/map-art/texture-groups';
import { TILE_CATALOG, tileAssetPath } from '@/lib/constants/tilesets/catalog';
import { useGroupedItems } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';

export type TextureTarget = 'floor' | 'wall';

interface Swatch {
    id: string;
    tile: (typeof TILE_CATALOG)[number];
    name: string;
    animated: boolean;
    group: TextureGroupId | null;
}

const tileOf = (match: (tile: (typeof TILE_CATALOG)[number]) => boolean) =>
    TILE_CATALOG.find(match);

const FLOORS = FLOOR_MATERIALS.flatMap(({ code, animation }) => {
    const tile = tileOf((def) => def.id === code && !!def.assetFile);

    return tile ? [
              {
                  id: String(code),
                  tile,
                  animated: !!animation,
                  group: textureGroupOf(tile),
              },
          ] : [];
});

const WALLS = WALL_MATERIALS.flatMap(({ id, texture }) => {
    const tile = tileOf((def) => !!def.assetFile && tileAssetPath(def) === texture);

    return tile ? [{ id, tile, animated: false, group: textureGroupOf(tile) }] : [];
});

export function TexturePalette({
    target,
    selected,
    onSelect,
}: {
    target: TextureTarget;
    selected: string;
    onSelect: (id: string) => void;
}) {
    const tiles = useTranslator('tileLabels');

    const maps = useTranslator('maps');

    const swatches: Swatch[] = (target === 'floor' ? FLOORS : WALLS).map(
        ({ id, tile, animated, group }) => ({
            id,
            tile,
            animated,
            group,
            name:
                target === 'floor'
                    ? tiles.has(tile.key)
                        ? tiles(tile.key)
                        : tile.key
                    : maps(`editor.art.wallMaterial.${id}`),
        })
    );

    const sections = useGroupedItems({
        items: swatches,
        order: TEXTURE_GROUPS,
        groupOf: (swatch) => swatch.group,
        isSelected: (swatch) => swatch.id === selected,
        searching: false,
    });

    const grid = (items: Swatch[]) => (
        <div className="grid grid-cols-5 gap-1">
            {items.map(({ id, tile, name, animated }) => (
                <Button
                    key={id}
                    type="button"
                    variant="outline"
                    aria-label={name}
                    title={name}
                    aria-pressed={selected === id}
                    onClick={() => onSelect(id)}
                    className={cn(
                        'relative w-full min-w-0 items-center justify-center overflow-hidden bg-black/30 p-0',
                        selected === id
                            ? 'border-hud-accent'
                            : 'border-hud-rule hover:border-hud-muted'
                    )}
                >
                    <TileAssetImage
                        tile={tile}
                        alt=""
                        className="size-full object-cover"
                    />
                    {animated && <AnimatedBadge />}
                </Button>
            ))}
        </div>
    );

    if (target === 'wall') return grid(swatches);

    return (
        <GroupedPalette
            sections={sections}
            labelOf={(id) => maps(`editor.tiles.group.${id}`)}
            renderItems={grid}
        />
    );
}
