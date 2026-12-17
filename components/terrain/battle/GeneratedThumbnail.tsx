'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import type { GeneratedBattle } from '@/lib/utils/terrain/generate/battle';
import { renderThumbnail } from '@/lib/utils/terrain/generate/battle/thumbnail';

export function GeneratedThumbnail({ generated, className }: { generated: GeneratedBattle; className?: string }) {
    const t = useTranslations('terrain.battle');

    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = ref.current;

        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) return;

        const img = renderThumbnail(generated.scene, generated.masks);

        canvas.width = img.w;
        canvas.height = img.h;
        ctx.putImageData(new ImageData(new Uint8ClampedArray(img.rgba), img.w, img.h), 0, 0);
    }, [generated]);

    return (
        <canvas
            ref={ref}
            role="img"
            aria-label={t('preview')}
            data-generated-preview
            className={className ?? 'h-auto w-full rounded-sm border border-hud-rule'}
        />
    );
}
