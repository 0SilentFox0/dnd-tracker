'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useEscape, useSuppressSingleKeys } from '@/lib/hooks/common';
import { isTyping } from '@/lib/utils/common/is-typing';
import { isTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';
import { closePolygon } from '@/lib/utils/world/geometry';
import type { MapPoint, Polygon } from '@/types/campaign/world';

export type WorldTool =
    | 'select'
    | 'point'
    | 'zone'
    | 'entry'
    | 'move'
    | 'enemy';

export type WorldMode = 'build' | 'play';

export const MODE_TOOLS: Record<WorldMode, readonly WorldTool[]> = {
    build: ['select', 'point', 'zone', 'entry', 'enemy'],
    play: ['move'],
};

export const MODE_HOME_TOOL: Record<WorldMode, WorldTool> = {
    build: 'select',
    play: 'move',
};

interface Actions {
    onPoint(p: MapPoint): void;
    onZone(polygon: Polygon): void;
    onEntry(p: MapPoint): void;
    onEnemy(p: MapPoint): void;
    onMove?(p: MapPoint): void;
}

const POINT_DEBOUNCE_MS = 400;

const POINT_DEBOUNCE_DIST = 0.02;

// physical keys, so the shortcuts work on any keyboard layout
export const TOOL_HOTKEYS: Record<string, WorldTool> = {
    KeyV: 'select',
    KeyP: 'point',
    KeyZ: 'zone',
    KeyE: 'entry',
    KeyM: 'move',
    KeyX: 'enemy',
};

export function useMapDrawing(
    actions: Actions,
    enabled = true,
    allowed: readonly WorldTool[] = MODE_TOOLS.build
) {
    useSuppressSingleKeys();

    const [tool, setToolState] = useState<WorldTool>('select');

    const [pinned, setPinned] = useState(false);

    const [draft, setDraft] = useState<MapPoint[]>([]);

    const setTool = useCallback((t: WorldTool, pin = false) => {
        setToolState(t);
        setPinned(pin);
        setDraft([]);
    }, []);

    const lastPoint = useRef<{ p: MapPoint; at: number } | null>(null);

    const undoVertex = useCallback(() => setDraft((d) => d.slice(0, -1)), []);

    const cancel = useCallback(() => setDraft([]), []);

    const finish = useCallback(() => {
        const polygon = closePolygon(draft);

        if (!polygon) return;

        actions.onZone(polygon);

        if (pinned) setDraft([]);
        else setTool('select');
    }, [draft, actions, pinned, setTool]);

    useEffect(() => {
        if (!enabled) return;

        const onKey = (e: KeyboardEvent) => {
            if (
                isTerrainEditorOpen() ||
                isTyping(e.target) ||
                e.metaKey ||
                e.ctrlKey ||
                e.altKey
            )
                return;

            if (
                e.target instanceof Element &&
                e.target.closest('[role=dialog]')
            )
                return;

            const hotkey = TOOL_HOTKEYS[e.code];

            if (hotkey) {
                if (allowed.includes(hotkey)) setTool(hotkey);
            } else if (e.key === 'Backspace' && tool === 'zone') undoVertex();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [enabled, tool, undoVertex, setTool, allowed]);

    useEscape(
        enabled,
        (e) => {
            if (
                isTyping(e.target) ||
                e.metaKey ||
                e.ctrlKey ||
                e.altKey ||
                (e.target instanceof Element &&
                    e.target.closest('[role=dialog]'))
            )
                return;

            if (tool === 'zone' && draft.length) cancel();
            else if (tool !== allowed[0]) setTool(allowed[0]);
        },
        { target: 'window', preventDefault: false }
    );

    const handlers = useMemo<{
        onMapClick(p: MapPoint): void;
        onMapDoubleClick(p: MapPoint): void;
    }>(
        () => ({
            onMapClick: (p) => {
                if (tool === 'point' || tool === 'enemy') {
                    const last = lastPoint.current;

                    const now = Date.now();

                    lastPoint.current = { p, at: now };

                    // a double-click/tap fires two clicks: create only one marker
                    if (
                        last &&
                        now - last.at < POINT_DEBOUNCE_MS &&
                        Math.hypot(p.x - last.p.x, p.y - last.p.y) <
                            POINT_DEBOUNCE_DIST
                    )
                        return;

                    if (tool === 'enemy') actions.onEnemy(p);
                    else actions.onPoint(p);

                    if (!pinned) setTool('select');
                } else if (tool === 'zone') setDraft((d) => [...d, p]);
                else if (tool === 'entry') {
                    if (!pinned) setTool('select');

                    actions.onEntry(p);
                } else if (tool === 'move') actions.onMove?.(p);
            },
            onMapDoubleClick: () => {
                if (tool === 'zone') finish();
            },
        }),
        [tool, pinned, actions, finish, setTool]
    );

    return {
        tool,
        setTool,
        pinned: { value: pinned },
        draft,
        handlers,
        undoVertex,
        cancel,
        finish,
    };
}
