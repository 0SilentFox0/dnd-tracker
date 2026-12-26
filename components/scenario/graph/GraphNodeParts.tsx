import { useTranslations } from 'next-intl';

import { GraphNodeAvatar } from './GraphNodeAvatar';

import { GRAPH_TYPE_STYLE } from '@/lib/constants/campaign/scenario-graph';
import { graphImageSrc } from '@/lib/utils/scenario/graph/image';
import type { PositionedNode } from '@/lib/utils/scenario/graph/layout';

const TITLE_MAX = 19;

const SIDE_TITLE_MAX = 14;

const LABEL_MAX = 26;

const HALO = {
    stroke: 'var(--background)',
    strokeWidth: 3.5,
    paintOrder: 'stroke',
    strokeLinejoin: 'round',
} as const;

const clip = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max)}…` : text;

/** `side`: a page outside the story line, drawn smaller and dashed. */
export type CardSize = { w: number; h: number; side: boolean };

export type NodeLook = {
    accent: string;
    /** Selected, matched or hovered. */
    active: boolean;
    /** Selected or matched. */
    strong: boolean;
};

export function SceneCard({
    node,
    size: { w, h, side },
    look: { accent, active, strong },
}: {
    node: PositionedNode;
    size: CardSize;
    look: NodeLook;
}) {
    return (
        <>
            <rect
                className="graph-shape"
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                rx={11}
                fill="var(--card)"
                stroke={active ? accent : 'var(--border)'}
                strokeWidth={strong ? 2.5 : 1.5}
                strokeDasharray={side ? '5 3' : undefined}
            />
            <rect
                x={-w / 2 + 6}
                y={-h / 2 + 7}
                width={4}
                height={h - 14}
                rx={2}
                fill={accent}
                pointerEvents="none"
            />
            <text
                x={-w / 2 + 18}
                y={side ? -2 : -5}
                fontSize={10.5}
                fill="var(--muted-foreground)"
                pointerEvents="none"
            >{`#${(node.order ?? 0) + 1}`}</text>
            <text
                x={-w / 2 + 18}
                y={side ? 11 : 12}
                fontSize={12.5}
                fontWeight={600}
                fill="currentColor"
                pointerEvents="none"
            >
                {clip(node.label, side ? SIDE_TITLE_MAX : TITLE_MAX)}
            </text>
        </>
    );
}

export function EntityDisc({
    node,
    r,
    look: { accent, strong },
}: {
    node: PositionedNode;
    r: number;
    look: NodeLook;
}) {
    const Icon = node.type && GRAPH_TYPE_STYLE[node.type].icon;

    const glyph = Icon ? (
        <Icon
            x={-9}
            y={-9}
            width={18}
            height={18}
            color={accent}
            pointerEvents="none"
        />
    ) : null;

    const avatar = graphImageSrc(node.image);

    return (
        <>
            <circle
                className="graph-shape"
                r={r}
                fill={`color-mix(in srgb, ${accent} 22%, var(--card))`}
                stroke={accent}
                strokeWidth={strong ? 3 : 2}
                strokeDasharray={node.missing ? '4 3' : undefined}
            />
            {avatar ? (
                <GraphNodeAvatar
                    src={avatar}
                    r={r}
                    clipId={`ga-${node.id.replace(/[^a-zA-Z0-9]/g, '_')}`}
                    fallback={glyph}
                />
            ) : (
                glyph
            )}
        </>
    );
}

export function EntityLabel({ node, r }: { node: PositionedNode; r: number }) {
    return (
        <text
            y={r + 14}
            textAnchor="middle"
            fontSize={11.5}
            fontWeight={500}
            fill="currentColor"
            pointerEvents="none"
            style={{
                ...HALO,
                textDecoration: node.missing ? 'line-through' : undefined,
            }}
        >
            {clip(node.label, LABEL_MAX)}
        </text>
    );
}

export function HiddenBadge({
    count,
    at,
    accent,
}: {
    count: number;
    at: { x: number; y: number };
    accent: string;
}) {
    const t = useTranslations('scenarioGraph.graph');

    return (
        <g transform={`translate(${at.x} ${at.y})`} pointerEvents="none">
            <title>{t('hidden', { count })}</title>
            <rect x={-12} y={-9} width={24} height={18} rx={9} fill={accent} />
            <text
                textAnchor="middle"
                dy="0.35em"
                fontSize={10}
                fontWeight={700}
                fill="var(--background)"
            >{`+${count}`}</text>
        </g>
    );
}

export function MissingMark({ r }: { r: number }) {
    const t = useTranslations('scenarioGraph.graph');

    return (
        <g
            transform={`translate(${r * 0.7} ${-r * 0.7})`}
            pointerEvents="none"
            data-broken-marker="true"
        >
            <title>{t('missing')}</title>
            <circle r={7.5} fill="var(--destructive)" />
            <text
                textAnchor="middle"
                dy="0.35em"
                fontSize={10}
                fontWeight={700}
                fill="var(--background)"
            >
                !
            </text>
        </g>
    );
}
