'use client';

import { useTranslations } from 'next-intl';

import { HUD_GLASS, HudButton } from '@/components/hud';
import { useEscape } from '@/lib/hooks/common';

export function BrushHud({
    name,
    phone,
    onDone,
}: {
    name: string;
    phone: boolean;
    onDone: () => void;
}) {
    const t = useTranslations('battleDm.palette');

    // capture: wins over the DM drawer's own Esc handler
    useEscape(true, onDone, true);

    return (
        <div
            role="status"
            data-slot="brush-hud"
            className={`${HUD_GLASS} pointer-events-auto absolute left-1/2 ${phone ? 'bottom-[10rem]' : 'bottom-3'} z-30 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl px-3 py-1 text-sm text-hud-ink motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2`}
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
