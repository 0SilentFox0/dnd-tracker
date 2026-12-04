'use client';

import { type KeyboardEvent, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { AI_PANEL_WIDTH, type useAiPanelWidth } from '@/lib/hooks/ai';
import { usePointerDrag } from '@/lib/hooks/common';

export function ResizeHandle({
    panel,
}: {
    panel: ReturnType<typeof useAiPanelWidth>;
}) {
    const t = useTranslations('ai');

    const startWidth = useRef(panel.width);

    const { handlers } = usePointerDrag<HTMLDivElement>({
        onStart: () => {
            startWidth.current = panel.width;
        },
        onMove: ({ delta }) => panel.setWidth(startWidth.current - delta.x),
    });

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

        e.preventDefault();
        panel.setWidth(
            panel.width +
                (e.key === 'ArrowLeft'
                    ? AI_PANEL_WIDTH.step
                    : -AI_PANEL_WIDTH.step)
        );
    };

    return (
        <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t('panel.resizeLabel')}
            aria-valuenow={panel.width}
            aria-valuemin={AI_PANEL_WIDTH.min}
            aria-valuemax={panel.max}
            tabIndex={0}
            className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize touch-none hover:bg-primary/30 focus-visible:bg-primary/40 focus-visible:outline-none"
            {...handlers}
            onDoubleClick={panel.reset}
            onKeyDown={onKeyDown}
        />
    );
}
