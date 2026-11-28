'use client';

import { useTranslations } from 'next-intl';

import { HUD_GLASS, HudButton } from '@/components/hud';
import { useEscape } from '@/lib/hooks/common';

export function BrushHud({
    name,
    onDone,
}: {
    name: string;
    onDone: () => void;
}) {
    const t = useTranslations('battleDm.palette');

    // capture: wins over the DM drawer's own Esc handler
    useEscape(true, onDone, true);

    return (
        <div
            role="status"
            data-slot="brush-hud"
            className={`${HUD_GLASS} pointer-events-auto absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1 text-sm text-hud-ink motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2`}
        >
            <span className="text-hud-muted">{t('brush')}:</span>
            <b>{name}</b>
            <HudButton
                onClick={onDone}
                className="rounded-full border border-hud-accent px-2.5 py-0.5 text-hud-accent-fg"
            >
                {t('done')}
            </HudButton>
            <kbd className="text-xs text-hud-muted">{t('esc')}</kbd>
        </div>
    );
}
