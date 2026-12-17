import type { ComponentProps } from 'react';

import { HUD_FRAME_PANEL } from './surface';

import './tool/hud-tool.css';
import { cn } from '@/lib/utils';

type HudToolbarProps = ComponentProps<'div'> & {
    label?: string;
    framed?: boolean;
    orientation?: 'horizontal' | 'vertical';
};

export function HudToolbar({
    label,
    framed = false,
    orientation = 'horizontal',
    className,
    children,
    ...props
}: HudToolbarProps) {
    const vertical = orientation === 'vertical';

    return (
        <div
            role={label ? 'toolbar' : undefined}
            aria-label={label}
            aria-orientation={label && vertical ? 'vertical' : undefined}
            className={cn(
                'flex max-w-full items-center text-xs',
                vertical ? 'flex-col' : 'flex-row flex-wrap',
                framed
                    ? cn(
                          HUD_FRAME_PANEL,
                          'hud-tool-col',
                          vertical ? 'hud-tool-col-v' : 'hud-tool-col-h'
                      )
                    : 'gap-1.5 rounded-lg border border-hud-rule bg-[var(--palette-panel)] p-1.5',
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
}
