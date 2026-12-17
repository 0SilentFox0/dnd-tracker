'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { HudIconButton } from '@/components/hud';

export function SlidePager({
    index,
    count,
    onStep,
}: {
    index: number;
    count: number;
    onStep(dir: -1 | 1): void;
}) {
    const te = useTranslations('showEditor');

    return (
        <div className="flex items-center justify-center gap-1 text-hud-bone">
            <HudIconButton
                aria-label={te('workspace.prev')}
                disabled={index <= 0}
                onClick={() => onStep(-1)}
            >
                <ChevronLeft className="size-4" />
            </HudIconButton>
            <span
                aria-live="polite"
                className="min-w-14 text-center text-sm tabular-nums"
            >
                {te('workspace.counter', { index: index + 1, count })}
            </span>
            <HudIconButton
                aria-label={te('workspace.next')}
                disabled={index >= count - 1}
                onClick={() => onStep(1)}
            >
                <ChevronRight className="size-4" />
            </HudIconButton>
        </div>
    );
}
