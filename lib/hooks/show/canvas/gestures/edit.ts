import {
    editAction,
    editChanged,
    editPreview,
    startEdit,
} from '../layer-gestures';
import type { GestureContext, GestureSession, Press } from './context';

import { type Handle, hitLayer } from '@/lib/utils/show/layers/geometry';

/** Select, move and resize: a handle keeps the selection, a press elsewhere replaces it. */
export function startSelect(
    { tools, layers, aspect, tol }: GestureContext,
    { at, target: el }: Press
): GestureSession | null {
    const handle = el.closest?.('[data-handle]');

    const target = handle ? tools.selection : hitLayer(layers, at, aspect, tol);

    if (!handle) tools.select(target);

    const g =
        target &&
        startEdit(layers, target, {
            handle: (handle?.getAttribute('data-handle') ??
                null) as Handle | null,
            origin: at,
            aspect,
        });

    if (!g) return null;

    return {
        move(_, to, square) {
            g.to = to;
            g.square = square;
        },
        show(c, active) {
            if (active) c.ui.setPreview(editPreview(g));
        },
        commit(c, active) {
            if (active && editChanged(g)) c.undo.run(editAction(g, c.slide.id));
        },
    };
}
