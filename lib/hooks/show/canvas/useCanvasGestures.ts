'use client';

import {
    type MouseEvent,
    type PointerEvent,
    useLayoutEffect,
    useRef,
} from 'react';

import {
    type GestureEnv,
    type GestureSession,
    readContext,
} from './gestures/context';
import { hoverLine, type LineStart } from './gestures/ink';
import { startGesture } from './gestures/start';
import { openLabel } from './gestures/text';
import { closeZone, isZoneTool } from './gestures/zone';

import { usePointerDrag } from '@/lib/hooks/common/input/usePointerDrag';

export function useCanvasGestures(env: GestureEnv) {
    const latest = useRef(env);

    useLayoutEffect(() => {
        latest.current = env;
    });

    const session = useRef<{ slideId: string; gesture: GestureSession } | null>(
        null
    );

    const lineStart: LineStart = useRef(null);

    const read = () => readContext(latest.current);

    const drag = usePointerDrag<HTMLDivElement>({
        threshold: 3,
        onStart: (e) => {
            const c = read();

            if (!c) return false;

            const gesture = startGesture(
                c,
                {
                    at: c.point(e),
                    square: e.shiftKey,
                    target: e.target as Element,
                },
                lineStart
            );

            session.current = gesture && { slideId: c.slide.id, gesture };

            if (gesture) c.ui.setPreview(null);

            return gesture !== null;
        },
        onMove: (info, e) => {
            const s = session.current;

            const c = read();

            if (!s || !c || c.slide.id !== s.slideId) return;

            s.gesture.move(c, c.point(e), e.shiftKey);
            s.gesture.show(c, info.active);
        },
        onEnd: (info, e, cancelled) => {
            const s = session.current;

            session.current = null;

            const c = read();

            if (!s || !c) return;

            c.ui.setPreview(null);

            if (cancelled || c.slide.id !== s.slideId) {
                s.gesture.cancel?.(c);

                return;
            }

            // A preview shown here would outlive the commit and ghost over undo.
            s.gesture.move(c, c.point(e), e.shiftKey);
            s.gesture.commit(c, info.active);
        },
    });

    const hover = (e: PointerEvent<HTMLDivElement>) => {
        drag.handlers.onPointerMove(e);

        const c = read();

        if (!c) return;

        const { draft, setDraft } = c.zones;

        if (draft?.kind === 'poly' && isZoneTool(c.tools.tool)) {
            setDraft({ ...draft, cursor: c.point(e) });

            return;
        }

        const start = lineStart.current;

        if (start?.slideId === c.slide.id && !drag.dragging())
            hoverLine(c, start.at, c.point(e));
    };

    const closePoly = () => {
        const c = read();

        if (c) closeZone(c);
    };

    const doubleClick = (e: MouseEvent<HTMLDivElement>) => {
        const c = read();

        if (!c) return;

        if (c.tools.tool === 'select') openLabel(c, c.point(e));
        else closeZone(c);
    };

    return {
        handlers: { ...drag.handlers, onPointerMove: hover },
        onDoubleClick: doubleClick,
        closePoly,
        reset: () => {
            lineStart.current = null;
            session.current = null;
            drag.cancel();
            latest.current.ui.setPreview(null);
        },
    };
}
