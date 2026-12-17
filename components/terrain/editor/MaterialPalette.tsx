'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { materialsFor } from '@/lib/constants/terrain';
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

    const full = used.length >= limit;

    return (
        <div className="flex flex-col gap-1.5">
            <div
                role="group"
                aria-label={t('palette.materials')}
                className="grid grid-cols-2 gap-1.5"
            >
                {materialsFor(mode).map((material) => {
                    const active = material.id === value;

                    const blocked = full && !used.includes(material.id);

                    return (
                        <HudButton
                            key={material.id}
                            aria-pressed={active}
                            disabled={blocked}
                            onClick={() => onChange(material.id)}
                            className={cn(
                                'ds-interactive flex items-center gap-2 rounded-lg border px-2 py-1.5 text-sm',
                                active
                                    ? 'border-hud-accent text-hud-accent-fg'
                                    : 'border-hud-line text-hud-ink'
                            )}
                        >
                            <span
                                aria-hidden
                                className="size-4 shrink-0 rounded-sm"
                                style={{
                                    backgroundColor:
                                        material.look[style].palette[0],
                                }}
                            />
                            <span className="min-w-0 truncate">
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
