'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';

import { HUD_TOP_TILE, HudIconButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { useIsMac } from '@/lib/hooks/common';
import { searchWindow } from '@/lib/hooks/help';
import { cn } from '@/lib/utils';
import { hotkeyLabel } from '@/lib/utils/common/browser/hotkey';

// memoised: the battle top row re-renders on every delta
export const HelpSearchButton = memo(function HelpSearchButton({
    variant = 'header',
}: {
    variant?: 'header' | 'battle';
}) {
    const t = useTranslations('common.helpSearch');

    const key = hotkeyLabel('Mod-k', useIsMac());

    const label = t('title');

    const hint = `${label} (${key})`;

    if (variant === 'battle')
        return (
            <HudIconButton
                size="md"
                aria-label={label}
                title={hint}
                onClick={searchWindow.open}
                className={cn(
                    HUD_TOP_TILE,
                    "md:w-auto md:gap-1.5 md:px-2.5 max-md:relative max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10 max-md:before:absolute max-md:before:-inset-1 max-md:before:content-['']"
                )}
            >
                <Search className="size-6 max-md:size-5" aria-hidden />
                <kbd className="text-xs max-md:hidden" aria-hidden>
                    {key}
                </kbd>
            </HudIconButton>
        );

    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            title={hint}
            onClick={searchWindow.open}
            className="w-9 gap-1.5 text-hud-muted hover:bg-transparent hover:text-hud-ink sm:w-auto sm:px-2"
        >
            <Search className="size-5" aria-hidden />
            <kbd className="text-xs max-sm:hidden" aria-hidden>
                {key}
            </kbd>
        </Button>
    );
});
