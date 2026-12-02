'use client';

import type { PointerEventHandler } from 'react';
import Image from 'next/image';

import { toMediaUrl } from '@/lib/utils/common/image-url';

interface Props {
    image: { width: number; height: number };
    imageSrc: string;
    grid: {
        backgroundCols: number;
        backgroundRows: number;
        gridOffset: { x: number; y: number };
    };
    draft: { x: number; y: number; w: number; h: number } | null;
    opacity: number;
    zoom: number;
    handlers: {
        onDown: PointerEventHandler<HTMLDivElement>;
        onMove: PointerEventHandler<HTMLDivElement>;
    };
}

export function CalibrationSurface({
    image,
    imageSrc,
    grid,
    draft,
    opacity,
    zoom,
    handlers,
}: Props) {
    return (
        <div
            data-testid="calibration-surface"
            className="relative mx-auto shrink-0 touch-none overflow-hidden rounded-lg border border-hud-rule select-none"
            style={{
                aspectRatio: `${image.width} / ${image.height}`,
                width: `calc(min(100%, 62dvh * ${image.width / image.height}) * ${zoom})`,
            }}
            onPointerDown={handlers.onDown}
            onPointerMove={handlers.onMove}
        >
            <Image
                src={toMediaUrl(imageSrc)}
                alt=""
                fill
                sizes="(min-width: 1024px) 64rem, 100vw"
                className="pointer-events-none object-fill"
            />
            <svg
                viewBox={`0 0 ${image.width} ${image.height}`}
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{ opacity: opacity }}
                aria-hidden
            >
                <defs>
                    <pattern
                        id="calibration-grid"
                        patternUnits="userSpaceOnUse"
                        width={image.width / grid.backgroundCols}
                        height={image.height / grid.backgroundRows}
                        x={
                            (grid.gridOffset.x * image.width) /
                            grid.backgroundCols
                        }
                        y={
                            (grid.gridOffset.y * image.height) /
                            grid.backgroundRows
                        }
                    >
                        <path
                            d={`M ${image.width / grid.backgroundCols} 0 V ${image.height / grid.backgroundRows} H 0`}
                            fill="none"
                            stroke="var(--hud-accent)"
                            strokeWidth={1}
                            vectorEffect="non-scaling-stroke"
                        />
                    </pattern>
                </defs>
                <rect
                    width={image.width}
                    height={image.height}
                    fill="url(#calibration-grid)"
                />
            </svg>
            {draft && (
                <div
                    data-testid="calibration-draft"
                    className="pointer-events-none absolute border-2 border-hud-accent bg-hud-panel-2"
                    style={{
                        left: `${(draft.x / image.width) * 100}%`,
                        top: `${(draft.y / image.height) * 100}%`,
                        width: `${(draft.w / image.width) * 100}%`,
                        height: `${(draft.h / image.height) * 100}%`,
                    }}
                />
            )}
        </div>
    );
}
