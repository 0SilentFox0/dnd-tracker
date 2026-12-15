'use client';

import { useTranslations } from 'next-intl';

import { HudToggleChip, HudToolbar } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { MOVE_COLORS } from '@/lib/constants/battle-move-color';
import type { MapMoveColorTool } from '@/lib/hooks/battle';

export function MapMoveColorPanel({ tool }: { tool: MapMoveColorTool }) {
    const t = useTranslations('battle.map');

    return (
        <HudToolbar
            label={t('moveColor.title')}
            className="max-w-[calc(100%-1rem)] text-hud-bone"
        >
            {MOVE_COLORS.map(({ key, hex }) => {
                return (
                    <HudToggleChip
                        key={key}
                        aria-label={t(`moveColor.${key}`)}
                        active={tool.current === hex}
                        disabled={tool.pending}
                        onClick={() => tool.choose(hex)}
                        className="px-2 pointer-coarse:min-h-8"
                    >
                        <span
                            aria-hidden
                            className="block size-3.5 rounded-full border border-black/40"
                            style={{ background: hex }}
                        />
                    </HudToggleChip>
                );
            })}
            <Button
                variant="outline"
                disabled={tool.pending || !tool.current}
                onClick={() => tool.choose(null)}
                className="h-7 bg-black/60 px-2 text-xs text-hud-muted hover:text-hud-bone"
            >
                {t('moveColor.reset')}
            </Button>
        </HudToolbar>
    );
}
