'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';

import {
    type CardSize,
    EntityDisc,
    EntityLabel,
    HiddenBadge,
    MissingMark,
    type NodeLook,
    SceneCard,
} from './GraphNodeParts';

import {
    GRAPH_SCENE_H,
    GRAPH_SCENE_W,
    GRAPH_TYPE_STYLE,
} from '@/lib/constants/campaign/scenario-graph';
import type { PositionedNode } from '@/lib/utils/scenario/graph/layout';

export const GRAPH_STATUS_COLOR = {
    draft: 'var(--color-hud-accent-fg)',
    ready: 'var(--color-hud-good)',
    played: 'var(--color-hud-good-dim)',
    personal: 'var(--color-chart-2)',
} as const;

const cardSize = (side: boolean): CardSize => ({
    side,
    w: side ? GRAPH_SCENE_W * 0.76 : GRAPH_SCENE_W,
    h: side ? GRAPH_SCENE_H * 0.78 : GRAPH_SCENE_H,
});

export interface GraphNodeShapeProps {
    node: PositionedNode;
    selected: boolean;
    dimmed: boolean;
    matched: boolean;
    hovered: boolean;
    labelled: boolean;
    actions: {
        onHover: (id: string | null) => void;
        onSelect: (id: string) => void;
        onClear: () => void;
        onOpen: (node: PositionedNode) => void;
    };
}

function GraphNodeShapeImpl({
    node,
    selected,
    dimmed,
    matched,
    hovered,
    labelled,
    actions,
}: GraphNodeShapeProps) {
    const { onHover, onSelect, onClear, onOpen } = actions;

    const t = useTranslations('scenarioGraph.graph');

    const isScene = node.kind === 'scene';

    const accent = isScene
        ? GRAPH_STATUS_COLOR[node.status ?? 'draft']
        : node.type
          ? GRAPH_TYPE_STYLE[node.type].color
          : 'currentColor';

    const showLabel = selected || matched || labelled || hovered;

    const size = cardSize(isScene && node.pageKind !== 'scene');

    const r = 16 + Math.min(node.degree, 8);

    const look: NodeLook = {
        accent,
        active: selected || matched || hovered,
        strong: selected || matched,
    };

    return (
        <g
            transform={`translate(${node.x} ${node.y})`}
            tabIndex={0}
            role="button"
            aria-label={
                node.missing
                    ? `${node.label} (${t('missing')})`
                    : node.hidden > 0
                      ? `${node.label} (${t('hidden', { count: node.hidden })})`
                      : node.label
            }
            aria-pressed={selected}
            data-node-id={node.id}
            data-missing={node.missing ? 'true' : undefined}
            data-dimmed={dimmed ? 'true' : undefined}
            className={`graph-node outline-none focus-visible:[&>.graph-shape]:stroke-[3] ${node.missing ? 'graph-node-missing' : ''} ${selected ? 'graph-node-selected' : ''}`}
            style={{
                opacity: dimmed ? 0.12 : node.missing ? 0.65 : 1,
                cursor: 'pointer',
                filter: look.active ? `drop-shadow(0 0 7px ${accent})` : undefined,
                transition: 'opacity 120ms',
            }}
            onClick={() => onSelect(node.id)}
            onDoubleClick={() => onOpen(node)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(node.id);
                } else if (e.key === 'Escape') onClear();
            }}
            onPointerEnter={() => onHover(node.id)}
            onPointerLeave={() => onHover(null)}
        >
            <title>{node.label}</title>
            {isScene ? (
                <SceneCard node={node} size={size} look={look} />
            ) : (
                <EntityDisc node={node} r={r} look={look} />
            )}
            {selected ? (
                <circle
                    r={r + 5}
                    fill="none"
                    stroke={accent}
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    opacity={0.8}
                    pointerEvents="none"
                    style={{ display: isScene ? 'none' : undefined }}
                />
            ) : null}
            {node.hidden > 0 ? (
                <HiddenBadge
                    count={node.hidden}
                    at={{ x: size.w / 2 - 4, y: -size.h / 2 - 2 }}
                    accent={accent}
                />
            ) : null}
            {node.missing ? <MissingMark r={r} /> : null}
            {!isScene && showLabel ? <EntityLabel node={node} r={r} /> : null}
        </g>
    );
}

export const GraphNodeShape = memo(GraphNodeShapeImpl);
