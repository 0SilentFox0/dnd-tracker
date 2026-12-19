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
    onImageError?(): void;
    color?: string;
    disabled?: boolean;
    variant?: 'tile' | 'card';
    /** One line under the title; card variant only. */
    description?: string;
    /** On/off switch: greyed when off. */
    toggle?: boolean;
}

export function SwatchTile({
    label,
    active,
    onSelect,
    src,
    unoptimized,
    onImageError,
    color,
    disabled,
    variant = 'tile',
    description,
    toggle,
}: SwatchTileProps) {
    const card = variant === 'card';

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
                    !color && 'bg-hud-field'
                )}
                style={color ? { backgroundColor: color } : undefined}
            >
                {src && (
                    <Image
                        src={src}
                        alt={label}
                        fill
                        sizes={card ? '160px' : '80px'}
                        unoptimized={unoptimized}
                        onError={onImageError}
                        className="object-cover"
                    />
                )}
            </span>
            {card ? (
                <span className="flex w-full flex-col gap-0.5 px-1.5 pt-0.5 pb-1 text-left">
                    <span className="truncate font-medium">{label}</span>
                    {description && <span className="line-clamp-2 text-[11px] leading-snug opacity-75">{description}</span>}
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
