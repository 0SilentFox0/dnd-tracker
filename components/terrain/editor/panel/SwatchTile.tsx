'use client';

import Image from 'next/image';
import type { LucideIcon } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { DISABLED_CLASS } from '@/components/ui/disabled';
import { cn } from '@/lib/utils';

export interface SwatchTileProps {
    label: string;
    active: boolean;
    onSelect(): void;
    /** Rendered image (`contain` shows a cut-out picture whole; `unoptimized` for data URLs and other non-optimizable sources); without `src` the tile shows the `icon` or the flat `color` square. */
    art?: { src?: string; icon?: LucideIcon; contain?: boolean; unoptimized?: boolean; color?: string };
    disabled?: boolean;
    /** Wide 16:10 card with an optional line under the title; the default is a square tile. */
    card?: { description?: string };
    /** On/off switch: greyed when off. */
    toggle?: boolean;
}

export function SwatchTile({
    label,
    active,
    onSelect,
    art,
    disabled,
    card: cardOptions,
    toggle,
}: SwatchTileProps) {
    const card = !!cardOptions;

    const Icon = art?.icon;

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
                toggle && !active && 'opacity-50 grayscale',
                disabled && DISABLED_CLASS
            )}
        >
            <span
                className={cn(
                    'relative block w-full overflow-hidden rounded-lg',
                    card ? 'aspect-[16/10]' : 'aspect-square',
                    !art?.color && 'bg-hud-field'
                )}
                style={art?.color ? { backgroundColor: art.color } : undefined}
            >
                {Icon && <Icon aria-hidden className="absolute inset-0 m-auto size-1/2" />}
                {art?.src && (
                    <Image
                        src={art.src}
                        alt={label}
                        fill
                        sizes={card ? '160px' : '80px'}
                        unoptimized={art.unoptimized}
                        className={art.contain ? 'object-contain p-0.5' : 'object-cover'}
                    />
                )}
            </span>
            {card ? (
                <span className="flex w-full flex-col gap-0.5 px-1.5 pt-0.5 pb-1 text-left">
                    <span className="truncate font-medium">{label}</span>
                    {cardOptions.description && (
                        <span className="line-clamp-2 text-xs leading-snug opacity-75">{cardOptions.description}</span>
                    )}
                </span>
            ) : (
                <span className="w-full truncate text-center">{label}</span>
            )}
        </HudButton>
    );
}

const COLS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' } as const;

export function SwatchGrid({
    label,
    children,
    cols = 3,
}: {
    label: string;
    children: React.ReactNode;
    cols?: keyof typeof COLS;
}) {
    return (
        <div role="group" aria-label={label} className={cn('grid gap-1.5', COLS[cols])}>
            {children}
        </div>
    );
}
