'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { MicOff } from 'lucide-react';

import type { CallTileView } from '@/lib/hooks/call/room';
import { cn } from '@/lib/utils';

export function CallTile({
    tile,
    compact = false,
}: {
    tile: CallTileView;
    compact?: boolean;
}) {
    const t = useTranslations('call');

    const video = useRef<HTMLVideoElement>(null);

    const track = tile.cameraTrack;

    useEffect(() => {
        const el = video.current;

        if (!el || !track) return;

        track.attach(el);

        return () => void track.detach(el);
    }, [track]);

    return (
        <div
            data-speaking={tile.speaking || undefined}
            className={cn(
                'relative flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-hud-panel shadow-[inset_0_0_0_1px_var(--color-hud-line)]',
                compact ? 'h-[72px] w-32' : 'h-[90px] w-40',
                tile.speaking && 'shadow-[inset_0_0_0_2px_rgba(255,255,255,.7)]'
            )}
        >
            {track ? (
                <video
                    ref={video}
                    muted
                    playsInline
                    className="size-full object-cover"
                />
            ) : (
                <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-full bg-hud-muted/20 text-lg text-hud-ink uppercase"
                >
                    {tile.name.slice(0, 1)}
                </span>
            )}
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-black/55 px-1.5 py-0.5 text-xs text-hud-ink">
                <span className="min-w-0 flex-1 truncate">{tile.name}</span>
                {tile.micMuted && (
                    <MicOff
                        className="size-3 shrink-0"
                        aria-label={t('muted')}
                    />
                )}
            </span>
        </div>
    );
}
