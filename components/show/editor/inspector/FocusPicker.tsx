'use client';

import type { KeyboardEvent, PointerEvent } from 'react';
import { useTranslations } from 'next-intl';

import { SlideThumb } from '@/components/show/SlideThumb';
import { clamp } from '@/lib/utils/common/clamp';
import type { Slide } from '@/types/media/show';

type Point = { x: number; y: number };

const STEP = 0.05;

const round = (n: number) => Math.round(clamp(n, 0, 1) * 1000) / 1000;

export function FocusPicker({
    slide,
    value,
    onChange,
}: {
    slide: Slide;
    value: Point;
    onChange(v: Point): void;
}) {
    const te = useTranslations('showEditor');

    const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        onChange({
            x: round((e.clientX - rect.left) / rect.width),
            y: round((e.clientY - rect.top) / rect.height),
        });
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const d: Point =
            e.key === 'ArrowLeft'
                ? { x: -STEP, y: 0 }
                : e.key === 'ArrowRight'
                  ? { x: STEP, y: 0 }
                  : e.key === 'ArrowUp'
                    ? { x: 0, y: -STEP }
                    : e.key === 'ArrowDown'
                      ? { x: 0, y: STEP }
                      : { x: 0, y: 0 };

        if (!d.x && !d.y) return;

        e.preventDefault();
        onChange({ x: round(value.x + d.x), y: round(value.y + d.y) });
    };

    return (
        <div
            role="group"
            tabIndex={0}
            aria-label={te('look.focus')}
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            className="relative aspect-video w-full cursor-crosshair overflow-hidden rounded-lg border border-hud-rule focus-visible:ring-2 focus-visible:ring-hud-accent"
        >
            <SlideThumb
                slide={slide}
                width={320}
                height={180}
                className="size-full object-cover"
            />
            <span
                aria-hidden
                data-testid="focus-dot"
                style={{ left: `${value.x * 100}%`, top: `${value.y * 100}%` }}
                className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-hud-accent bg-hud-accent/30"
            />
        </div>
    );
}
