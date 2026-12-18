'use client';

import Image from 'next/image';

import { HudButton } from '@/components/hud';
import { DISABLED_CLASS } from '@/components/ui/disabled';
import { cn } from '@/lib/utils';

export interface SwatchTileProps {
    label: string;
    active: boolean;
    onSelect(): void;
    /** Rendered image; without it the tile shows the flat `color` square. */
    src?: string;
    /** `src` is a data URL or other non-optimizable source. */
    unoptimized?: boolean;
    color?: string;
    disabled?: boolean;
}

export function SwatchTile({ label, active, onSelect, src, unoptimized, color, disabled }: SwatchTileProps) {
    return (
        <HudButton
            aria-label={label}
            aria-pressed={active}
            title={label}
            disabled={disabled}
            onClick={onSelect}
            className={cn(
                'ds-interactive flex min-w-0 flex-col gap-1 rounded-lg border p-1 text-xs',
                active ? 'hud-frame-lit border-hud-accent text-hud-accent-fg ring-1 ring-hud-accent' : 'border-hud-line text-hud-ink',
                disabled && DISABLED_CLASS
            )}
        >
            <span
                className={cn('relative block aspect-square w-full overflow-hidden rounded-lg', !color && 'bg-hud-field')}
                style={color ? { backgroundColor: color } : undefined}
            >
                {src && (
                    <Image
                        src={src}
                        alt={label}
                        fill
                        sizes="80px"
                        unoptimized={unoptimized}
                        className="object-cover"
                    />
                )}
            </span>
            <span className="w-full truncate text-center">{label}</span>
        </HudButton>
    );
}

export function SwatchGrid({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div role="group" aria-label={label} className="grid grid-cols-3 gap-1.5">
            {children}
        </div>
    );
}
