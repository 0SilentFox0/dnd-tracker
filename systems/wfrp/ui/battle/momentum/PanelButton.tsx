'use client';

import type { ComponentProps } from 'react';

import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';

const PANEL_BUTTON =
    'h-10 w-full border border-white/25 px-2 text-left text-sm text-[var(--bone)] disabled:opacity-50';

export function PanelButton({
    className,
    ...props
}: ComponentProps<typeof HudButton>) {
    return (
        <HudButton
            type="button"
            className={cn(PANEL_BUTTON, className)}
            {...props}
        />
    );
}
