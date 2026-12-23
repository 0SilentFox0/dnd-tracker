import { eraseAlong, erasePreview, type Point, type Target } from '../layer-gestures';
import type { GestureContext, GestureSession, Press } from './context';

export function startErase(start: GestureContext, { at }: Press): GestureSession {
    const hits: Target[] = [];

    let last = at;

    const wipe = ({ layers, aspect, tol }: GestureContext, to: Point) => {
        for (const h of eraseAlong(layers, { from: last, to }, { aspect, tol }))
            if (!hits.some((x) => x.shapeId === h.shapeId)) hits.push(h);

        last = to;
    };

    wipe(start, at);

    return {
        move: wipe,
        show: (c) => c.ui.setPreview(erasePreview(hits)),
        commit: ({ undo, slide }) =>
            undo.run(
                ...hits.flatMap(({ layerId, shapeId }) =>
                    shapeId
                        ? [
                              {
                                  type: 'shapeRemove' as const,
                                  slideId: slide.id,
                                  layerId,
                                  shapeId,
                              },
                          ]
                        : []
                )
            ),
    };
}
