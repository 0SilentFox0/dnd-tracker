'use client';

import { useCallback, useMemo } from 'react';

import type {
    LookController,
    LookEditing,
    LookToolKind,
    MapLookTool,
    ToolSlot,
} from './types';
import { useLook } from './useLook';
import { useLookToolState } from './useLookToolState';

import { useEscape } from '@/lib/hooks/common';
import type { GridPoint } from '@/types/battle-grid';

const IDLE_CONTROLLER: LookController = {
    look: undefined,
    lights: [],
    pending: false,
    setLook: () => {},
    setLights: () => {},
};

export function useMapLookTool({
    controller,
    grid,
}: {
    controller: LookController | null;
    grid: { cols: number; rows: number };
}): MapLookTool | null {
    const toolState = useLookToolState();

    const look = useLook({
        controller: controller ?? IDLE_CONTROLLER,
        grid,
        toolState,
    });

    const { state, open } = toolState;

    const tool: LookToolKind =
        state.tool === 'paint' || state.tool === 'light' ? state.tool : 'none';

    const active = !!controller && tool !== 'none';

    const lampParams = look.light.params;

    const setTool = useCallback(
        (next: LookToolKind) =>
            open(
                next === 'light'
                    ? { tool: 'light', pendingLight: lampParams }
                    : { tool: next }
            ),
        [open, lampParams]
    );

    const closeTool = useCallback(() => setTool('none'), [setTool]);

    useEscape(active, closeTool);

    const { clickZone, clickLight } = look;

    const clickCell = useCallback(
        (p: GridPoint) => (tool === 'light' ? clickLight(p) : clickZone(p)),
        [tool, clickLight, clickZone]
    );

    const { commit, pending } = look.stroke;

    const cellBrush = tool === 'paint' && look.brush === 'cell';

    const editing = useMemo<LookEditing | null>(
        () =>
            active
                ? {
                      lights: look.lights,
                      picked: look.zoneFrom,
                      pending,
                      stroke: cellBrush ? commit : null,
                  }
                : null,
        [active, look.lights, look.zoneFrom, pending, cellBrush, commit]
    );

    const slot = useMemo<ToolSlot>(
        () => ({
            panLocked: false,
            toolActive: active,
            paletteOpen: active,
            clickCell,
            closeTool,
            raw: look,
        }),
        [active, clickCell, closeTool, look]
    );

    return useMemo(
        () =>
            controller
                ? { look, tool, setTool, active, editing, slot }
                : null,
        [controller, look, tool, setTool, active, editing, slot]
    );
}
