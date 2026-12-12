'use client';

import { Waves } from 'lucide-react';

import { TileAssetImage } from '@/components/maps/editor/TileAssetImage';
import { Button } from '@/components/ui/button';
import { FLOOR_MATERIALS, WALL_MATERIALS } from '@/lib/constants/map-art/materials';
import { TILE_CATALOG, tileAssetPath } from '@/lib/constants/tilesets/catalog';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';

export type TextureTarget = 'floor' | 'wall';

interface Swatch {
    id: string;
    tile: (typeof TILE_CATALOG)[number];
    name: string;
    animated: boolean;
}

const tileOf = (match: (tile: (typeof TILE_CATALOG)[number]) => boolean) =>
    TILE_CATALOG.find(match);

const FLOORS = FLOOR_MATERIALS.flatMap(({ code, animation }) => {
    const tile = tileOf((def) => def.id === code && !!def.assetFile);

    return tile ? [{ id: String(code), tile, animated: !!animation }] : [];
});

const WALLS = WALL_MATERIALS.flatMap(({ id, texture }) => {
    const tile = tileOf((def) => !!def.assetFile && tileAssetPath(def) === texture);

    return tile ? [{ id, tile, animated: false }] : [];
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
        ({ id, tile, animated }) => ({
            id,
            tile,
            animated,
            name:
                target === 'floor'
                    ? tiles.has(tile.key)
                        ? tiles(tile.key)
                        : tile.key
                    : maps(`editor.art.wallMaterial.${id}`),
        })
    );

    return (
        <div className="grid grid-cols-5 gap-1">
            {swatches.map(({ id, tile, name, animated }) => (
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
                    {animated && (
                        <span
                            role="img"
                            aria-label={maps('editor.art.animated')}
                            className="absolute right-0.5 top-0.5 rounded-sm bg-black/60 p-0.5 text-hud-accent-fg"
                        >
                            <Waves className="size-3" aria-hidden />
                        </span>
                    )}
                </Button>
            ))}
        </div>
    );
}
