'use client';

import { dragZone, type LayerEditing } from '@/lib/hooks/show';

const STROKE = {
    fill: 'none',
    stroke: 'var(--hud-accent)',
    strokeWidth: 1.5,
    strokeDasharray: '5 4',
    vectorEffect: 'non-scaling-stroke',
} as const;

export function ZoneDraft({ edit }: { edit: LayerEditing }) {
    const { draft } = edit.zones;

    if (!draft) return null;

    let body = null;

    if (draft.kind === 'drag') {
        const zone = dragZone(draft, edit.surface.aspect);

        if (zone && zone.shape !== 'poly') {
            const { x, y, w, h } = zone.box;

            body =
                zone.shape === 'rect' ? (
                    <rect x={x} y={y} width={w} height={h} {...STROKE} />
                ) : (
                    <ellipse
                        cx={x + w / 2}
                        cy={y + h / 2}
                        rx={w / 2}
                        ry={h / 2}
                        {...STROKE}
                    />
                );
        }
    } else if (draft.pts.length) {
        const pts = [...draft.pts, ...(draft.cursor ?? [])];

        const points = pts
            .flatMap((v, i) => (i % 2 ? [] : [`${v},${pts[i + 1]}`]))
            .join(' ');

        body = (
            <>
                <polyline points={points} {...STROKE} />
                <ellipse
                    cx={draft.pts[0]}
                    cy={draft.pts[1]}
                    rx={0.006}
                    ry={0.006 * edit.surface.aspect}
                    fill="var(--hud-accent)"
                />
            </>
        );
    }

    return (
        <svg
            aria-hidden
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full"
        >
            {body}
        </svg>
    );
}
