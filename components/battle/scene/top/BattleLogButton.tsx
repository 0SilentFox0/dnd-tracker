'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { HUD_TOP_TILE, HudIconButton } from '@/components/hud';
import { actionIcon } from '@/components/hud/icons/battle';
import { cn } from '@/lib/utils';

const TYPING = 'input, textarea, select, [contenteditable]';

const LogIcon = actionIcon.railLog;

/** `L` toggles the log, whether the menu shows its button or not */
export function useLogHotkey(onToggle: () => void) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.code !== 'KeyL' || e.repeat || e.defaultPrevented) return;

            if (e.ctrlKey || e.metaKey || e.altKey) return;

            if ((e.target as Element | null)?.closest?.(TYPING)) return;

            onToggle();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [onToggle]);
}

export function BattleLogButton({
    open,
    onToggle,
}: {
    open: boolean;
    onToggle: () => void;
}) {
    const t = useTranslations('battle.drawers');

    return (
        <HudIconButton
            size="md"
            data-tour="battle.log"
            aria-label={t('log')}
            title={`${t('log')} (L)`}
            aria-pressed={open}
            onClick={onToggle}
            className={cn(
                HUD_TOP_TILE,
                "max-md:relative max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10 max-md:before:absolute max-md:before:-inset-1 max-md:before:content-['']",
                open && 'text-hud-accent-fg!'
            )}
        >
            <LogIcon className="size-6 max-md:size-5" aria-hidden />
        </HudIconButton>
    );
}
