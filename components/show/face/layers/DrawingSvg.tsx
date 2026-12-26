import {
    INK_WIDTH_FRACTION,
    TEXT_SIZE_FRACTION,
} from '@/lib/constants/media/show';
import { arrowHead } from '@/lib/utils/show/layers/geometry';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

const W = 1000;

type DrawingLayer = Extract<SlideLayer, { type: 'drawing' }>;

function Shape({ shape, h }: { shape: DrawShape; h: number }) {
    const sw = INK_WIDTH_FRACTION[shape.width] * W;

    const ink = `var(--ink-${shape.color})`;

    const common = {
        'data-shape-id': shape.id,
        stroke: ink,
        strokeWidth: sw,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        fill: 'none',
    };

    const sx = (x: number) => x * W;

    const sy = (y: number) => y * h;

    switch (shape.kind) {
        case 'stroke': {
            const pts = shape.pts.map((v, i) => (i % 2 ? sy(v) : sx(v)));

            return <polyline {...common} points={pts.join(' ')} />;
        }
        case 'line': {
            const [x1, y1, x2, y2] = shape.pts;

            return (
                <line
                    {...common}
                    x1={sx(x1)}
                    y1={sy(y1)}
                    x2={sx(x2)}
                    y2={sy(y2)}
                />
            );
        }
        case 'arrow': {
            const [x1, y1, x2, y2] = shape.pts;

            const head = arrowHead(
                sx(x1),
                sy(y1),
                sx(x2),
                sy(y2),
                Math.max(sw * 5, 14)
            );

            return (
                <g data-shape-id={shape.id}>
                    <line
                        {...common}
                        data-shape-id={undefined}
                        x1={sx(x1)}
                        y1={sy(y1)}
                        x2={sx(x2)}
                        y2={sy(y2)}
                    />
                    <polygon
                        points={head.join(' ')}
                        fill={ink}
                        stroke={ink}
                        strokeWidth={sw}
                        strokeLinejoin="round"
                    />
                </g>
            );
        }
        case 'rect':
            return (
                <rect
                    {...common}
                    x={sx(shape.box.x)}
                    y={sy(shape.box.y)}
                    width={sx(shape.box.w)}
                    height={sy(shape.box.h)}
                />
            );
        case 'ellipse':
            return (
                <ellipse
                    {...common}
                    cx={sx(shape.box.x + shape.box.w / 2)}
                    cy={sy(shape.box.y + shape.box.h / 2)}
                    rx={sx(shape.box.w / 2)}
                    ry={sy(shape.box.h / 2)}
                />
            );
        case 'text':
            return (
                <text
                    data-shape-id={shape.id}
                    className="show-ink-text"
                    x={sx(shape.at[0])}
                    y={sy(shape.at[1])}
                    fill={ink}
                    fontSize={TEXT_SIZE_FRACTION[shape.size] * W}
                    dominantBaseline="hanging"
                >
                    {shape.text}
                </text>
            );
    }
}

export function DrawingSvg({
    layers,
    aspect,
}: {
    layers: DrawingLayer[];
    aspect: number;
}) {
    const h = W / aspect;

    return (
        <svg
            viewBox={`0 0 ${W} ${h}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full"
            aria-hidden="true"
        >
            {layers.flatMap((l) =>
                l.shapes.map((s) => <Shape key={s.id} shape={s} h={h} />)
            )}
        </svg>
    );
}
