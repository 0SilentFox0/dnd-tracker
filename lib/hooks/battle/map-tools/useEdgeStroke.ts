'use client';

import {
    type PointerEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';

import { usePointerDrag } from '@/lib/hooks/common';
import {
    connectedEdgePath,
    edgeAtScreenPoint,
    gridOf,
    screenToUnit,
    UNIT,
} from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface EdgeEditing {
    existing: ReadonlySet<string>;
    erase?: boolean;
    committed?: { add: ReadonlySet<string>; remove: ReadonlySet<string> };
    ghost?: ReadonlySet<string>;
    onCommit(add: string[], remove: string[]): void;
}

interface Stroke {
    remove: boolean;
    sampled: string[];
    edges: Set<string>;
    last: { x: number; y: number };
}

const NO_EDGES: ReadonlySet<string> = new Set();

const SAMPLE_STEP = UNIT / 5;

type Dims = Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType'>;

function unitPoint(e: PointerEvent) {
    const svg = (e.currentTarget as SVGGraphicsElement).ownerSVGElement;

    const ctm = svg?.getScreenCTM();

    return ctm ? screenToUnit(ctm, e.clientX, e.clientY) : null;
}

function edgesBetween(
    map: Dims,
    from: { x: number; y: number },
    to: { x: number; y: number }
): string[] {
    const steps = Math.max(
        1,
        Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SAMPLE_STEP)
    );

    const out: string[] = [];

    for (let i = 1; i <= steps; i++) {
        const edge = edgeAtScreenPoint(
            map,
            from.x + ((to.x - from.x) * i) / steps,
            from.y + ((to.y - from.y) * i) / steps
        );

        if (edge) out.push(edge);
    }

    return out;
}

export function useEdgeStroke(map: Dims, editing: EdgeEditing) {
    const { cols, rows, gridType } = map;

    const strokeRef = useRef<Stroke | null>(null);

    const [pending, setPending] = useState<ReadonlySet<string>>(NO_EDGES);

    const [remove, setRemove] = useState(false);

    const latest = useRef(editing);

    useEffect(() => {
        latest.current = editing;
    });

    const drop = useCallback(() => {
        strokeRef.current = null;
        setPending(NO_EDGES);
    }, []);

    const { handlers } = usePointerDrag<SVGGElement>({
        onStart: (e) => {
            if (!e.isPrimary || e.button !== 0 || e.pointerType === 'touch')
                return false;

            const point = unitPoint(e);

            const edge =
                point &&
                edgeAtScreenPoint({ cols, rows, gridType }, point.x, point.y);

            if (!point || !edge) return false;

            const { existing, erase } = latest.current;

            const isRemove = Boolean(erase) || existing.has(edge);

            strokeRef.current = {
                remove: isRemove,
                sampled: [edge],
                edges: new Set([edge]),
                last: point,
            };
            setRemove(isRemove);
            setPending(new Set([edge]));
        },
        onMove: (_, e) => {
            const s = strokeRef.current;

            if (!s) return;

            const point = unitPoint(e);

            if (!point) return;

            const dims = { cols, rows, gridType };

            const added = edgesBetween(dims, s.last, point);

            s.last = point;

            if (!added.length) return;

            s.sampled.push(...added);

            const next = new Set(connectedEdgePath(gridOf(dims), s.sampled));

            const changed =
                next.size !== s.edges.size ||
                [...next].some((edge) => !s.edges.has(edge));

            s.edges = next;

            if (changed) setPending(next);
        },
        onEnd: (_, __, cancelled) => {
            const s = strokeRef.current;

            drop();

            if (!s || cancelled) return;

            const { existing, onCommit } = latest.current;

            const changed = [...s.edges].filter(
                (edge) => existing.has(edge) === s.remove
            );

            if (changed.length)
                onCommit(s.remove ? [] : changed, s.remove ? changed : []);
        },
    });

    return { handlers, pending, remove };
}
