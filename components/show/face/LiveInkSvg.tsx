'use client';

import { useEffect, useState } from 'react';

import { DrawingSvg } from './layers/DrawingSvg';

import { INK_CHUNK_MS, INK_WIDTH_FRACTION } from '@/lib/constants/media/show';
import {
    type EphemeralInkStore,
    useEphemeralInk,
} from '@/lib/hooks/show/live';
import { subscribe } from '@/lib/utils/canvas/ticker';
import {
    growing,
    strokePoints,
} from '@/lib/utils/show/layers/live-ink';
import type { LiveStroke } from '@/types/media/show-layers';

const W = 1000;

export function LiveInkSvg({
    ink,
    aspect,
    motion,
}: {
    ink: { stored: readonly LiveStroke[]; ink: EphemeralInkStore };
    aspect: number;
    motion: { stretch: boolean };
}) {
    const { stored } = ink;

    const ephemeral = useEphemeralInk(ink.ink, (s) => s.strokes);

    const [now, setNow] = useState(() => Date.now());

    const stretchMs = motion.stretch ? INK_CHUNK_MS : 0;

    const active = growing(ephemeral, now, stretchMs);

    useEffect(() => {
        if (!active) return;

        return subscribe(() => setNow(Date.now()), { fps: 30 });
    }, [active]);

    if (stored.length === 0 && ephemeral.length === 0) return null;

    const h = W / aspect;

    return (
        <div data-live-ink className="pointer-events-none absolute inset-0">
            {stored.length > 0 && (
                <DrawingSvg
                    aspect={aspect}
                    layers={[
                        {
                            id: 'live',
                            type: 'drawing',
                            start: 'auto',
                            shapes: stored.map((s) => ({
                                ...s,
                                kind: 'stroke' as const,
                            })),
                        },
                    ]}
                />
            )}
            {ephemeral.length > 0 && (
                <svg
                    viewBox={`0 0 ${W} ${h}`}
                    preserveAspectRatio="none"
                    className="absolute inset-0 size-full"
                    aria-hidden="true"
                >
                    {ephemeral.map((s) => (
                        <polyline
                            key={`${s.id}:${s.mode === 'laser' ? s.lastAt : ''}`}
                            data-stroke-id={s.id}
                            className={
                                s.mode === 'laser' ? 'show-laser' : undefined
                            }
                            fill="none"
                            stroke={`var(--ink-${s.color})`}
                            strokeWidth={INK_WIDTH_FRACTION[s.width] * W}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={strokePoints(s, now, stretchMs)
                                .map((v, i) => (i % 2 ? v * h : v * W))
                                .join(' ')}
                        />
                    ))}
                </svg>
            )}
        </div>
    );
}
