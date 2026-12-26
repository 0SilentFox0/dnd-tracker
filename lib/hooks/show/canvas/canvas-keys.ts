import type { KeyboardEvent } from 'react';

import type { Target } from './layer-gestures';
import type { SlideUndo } from './useSlideUndo';
import type { ZoneTools } from './useZoneTools';

import { EFFECT_KINDS } from '@/lib/constants/media/show';
import { chordBlocked } from '@/lib/hooks/common/input/shortcut-guard';
import {
    ANIMATE_KEY,
    type CanvasToolId,
    shapeForCode,
    toolForCode,
    ZONE_TOOLS,
} from '@/lib/utils/show/layers/tools';
import type { EffectKind } from '@/types/media/show-layers';

export interface KeyEnv {
    undo: SlideUndo;
    tool: CanvasToolId;
    selection: Target | null;
    zones: ZoneTools;
    textOpen: boolean;
    cancelText(): void;
    deselect(): void;
    setTool(t: CanvasToolId): void;
    reset(): void;
    removeShape(t: Required<Target>): void;
    removeLayer(layerId: string): void;
    addEffect(kind: EffectKind): void;
    closePoly(): void;
}

export function handleCanvasKey(e: KeyboardEvent<HTMLElement>, env: KeyEnv) {
    if (
        (e.target as Element | null)?.closest?.('input, textarea') ||
        chordBlocked(e.nativeEvent)
    )
        return;

    const { undo, zones, selection } = env;

    const mod = e.ctrlKey || e.metaKey;

    if (mod && !e.altKey && e.code === 'KeyZ') {
        e.preventDefault();

        if (e.shiftKey) undo.redo();
        else undo.undo();

        return;
    }

    if (e.code === 'Escape') {
        if (env.textOpen) env.cancelText();
        else if (zones.picker || zones.draft) zones.reset();
        else if (selection) env.deselect();
        else if (env.tool !== 'select') env.setTool('select');
        else env.reset();

        return;
    }

    if (!mod && (e.key === 'Delete' || e.key === 'Backspace')) {
        if (zones.draft?.kind === 'poly') {
            e.preventDefault();

            const pts = zones.draft.pts.slice(0, -2);

            zones.setDraft(pts.length ? { ...zones.draft, pts } : null);

            return;
        }

        if (zones.picker) {
            e.preventDefault();

            return;
        }
    }

    if (selection && !mod && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();

        if (selection.shapeId) env.removeShape(selection as Required<Target>);
        else env.removeLayer(selection.layerId);

        return;
    }

    if (mod || e.altKey || e.shiftKey) return;

    if (zones.picker && /^Digit[1-7]$/.test(e.code)) {
        env.addEffect(EFFECT_KINDS[Number(e.code.slice(5)) - 1]);

        return;
    }

    if (zones.picker) return;

    const shape = shapeForCode(e.code);

    if (shape && ZONE_TOOLS.has(env.tool)) {
        zones.setShape(shape);

        return;
    }

    if (e.code === 'Enter' && zones.draft?.kind === 'poly') {
        env.closePoly();

        return;
    }

    if (e.code === ANIMATE_KEY) {
        zones.toggleAnimate();

        return;
    }

    const tool = toolForCode(e.code);

    if (tool) env.setTool(tool);
}
