'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { BattleMapThumb } from '@/components/battle/list/BattleMapThumb';
import { HudButton } from '@/components/hud';
import type { BattleLibraryMap } from '@/lib/hooks/battles';
import { cn } from '@/lib/utils';

interface Props {
    library: BattleLibraryMap;
    map: BattleLibraryMap['maps'][number];
    onPick: (id: string) => void;
}

export function LibraryMapTile({ library, map, onPick }: Props) {
    const t = useTranslations('battleSetup.library');

    const { cols, rows } = map;

    const selected = map.id === library.selectedId;

    const tooLarge = Math.max(cols, rows) > library.maxSide;

    const disabled = library.isLocked || tooLarge;

    return (
        <HudButton
            type="button"
            aria-pressed={selected}
            aria-disabled={disabled || undefined}
            title={
                tooLarge ? t('tooLarge', { max: library.maxSide }) : undefined
            }
            onClick={() => {
                if (!disabled) onPick(map.id);
            }}
            className={cn(
                'ds-interactive relative block w-full rounded-lg p-1.5 text-left',
                selected && 'ring-2 ring-hud-accent',
                disabled && 'opacity-50'
            )}
        >
            <BattleMapThumb
                size="tile"
                map={{
                    background: map.thumb,
                    cols,
                    rows,
                    gridType: 'square',
                }}
            />
            {selected ? (
                <span
                    role="img"
                    aria-label={t('selectedMark')}
                    className="absolute top-3 right-3 rounded-full bg-hud-accent p-0.5 text-hud-accent-fg"
                >
                    <Check aria-hidden="true" className="h-4 w-4" />
                </span>
            ) : null}
            <span className="mt-1.5 block truncate text-sm font-medium text-hud-ink">
                {map.name}
            </span>
            <span className="block text-xs text-hud-muted tabular-nums">
                {t('size', { cols, rows })}
            </span>
        </HudButton>
    );
}
