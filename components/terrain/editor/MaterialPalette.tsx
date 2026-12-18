'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { DISABLED_CLASS } from '@/components/ui/disabled';
import { materialsFor } from '@/lib/constants/terrain';
import { useMaterialSwatches } from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';
import type { MaterialId, TerrainMode, TerrainStyle } from '@/types/terrain';

interface MaterialPaletteProps {
    mode: TerrainMode;
    style: TerrainStyle;
    value: MaterialId;
    used?: readonly MaterialId[];
    limit?: number;
    onChange(id: MaterialId): void;
}

export function MaterialPalette({
    mode,
    style,
    value,
    onChange,
    used = [],
    limit = Infinity,
}: MaterialPaletteProps) {
    const t = useTranslations('terrain');

    const tDynamic = useTranslator('terrain');

    const materials = materialsFor(mode);

    const swatches = useMaterialSwatches(
        materials.map((m) => m.id),
        style
    );

    const full = used.length >= limit;

    return (
        <div className="flex flex-col gap-1.5">
            <div
                role="group"
                aria-label={t('palette.materials')}
                className="grid grid-cols-3 gap-1.5"
            >
                {materials.map((material) => {
                    const active = material.id === value;

                    const blocked = full && !used.includes(material.id);

                    const look = material.look[style];

                    return (
                        <HudButton
                            key={material.id}
                            aria-pressed={active}
                            disabled={blocked}
                            onClick={() => onChange(material.id)}
                            className={cn(
                                'ds-interactive flex min-w-0 flex-col gap-1 rounded-lg border p-1 text-xs',
                                active
                                    ? 'border-hud-accent text-hud-accent-fg ring-1 ring-hud-accent'
                                    : 'border-hud-line text-hud-ink',
                                blocked && DISABLED_CLASS
                            )}
                        >
                            <span
                                aria-hidden
                                className="relative block aspect-square w-full overflow-hidden rounded-lg"
                                style={{ backgroundColor: look.palette[0] }}
                            >
                                {swatches.get(material.id) ? (
                                    <Image
                                        src={swatches.get(material.id) ?? ''}
                                        alt=""
                                        fill
                                        sizes="80px"
                                        unoptimized
                                        className="object-cover"
                                    />
                                ) : (
                                    look.texture && (
                                    <Image
                                        src={look.texture}
                                        alt=""
                                        fill
                                        sizes="80px"
                                        className="object-cover"
                                    />
                                    )
                                )}
                            </span>
                            <span className="w-full truncate text-center">
                                {tDynamic(`materials.${material.id}`)}
                            </span>
                        </HudButton>
                    );
                })}
            </div>
            {full && (
                <p className="text-xs text-hud-muted">{t('palette.limit')}</p>
            )}
        </div>
    );
}
