'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { toMediaUrl } from '@/lib/utils/common/image-url';
import { generatePuzzle } from '@/lib/utils/puzzle/generate';
import type { PuzzleSpec } from '@/types/media/show';

export function PuzzlePreview({
    spec,
    imageUrl,
}: {
    spec: PuzzleSpec;
    imageUrl: string;
}) {
    const t = useTranslations('show');

    const pieces = useMemo(() => generatePuzzle(spec), [spec]);

    const stroke = Math.max(spec.imageWidth, spec.imageHeight) / 400;

    return (
        <svg
            role="img"
            aria-label={t('puzzle.preview')}
            viewBox={`0 0 ${spec.imageWidth} ${spec.imageHeight}`}
            className="max-h-72 w-full rounded-sm bg-black"
        >
            <image
                href={toMediaUrl(imageUrl)}
                width={spec.imageWidth}
                height={spec.imageHeight}
                preserveAspectRatio="none"
            />
            {pieces.map((p) => (
                <path
                    key={p.id}
                    d={p.path}
                    fill="none"
                    stroke="white"
                    strokeOpacity={0.85}
                    strokeWidth={stroke}
                />
            ))}
        </svg>
    );
}
