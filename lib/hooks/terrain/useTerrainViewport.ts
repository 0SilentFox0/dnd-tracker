'use client';

import {
    type RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import type { TerrainPoint } from './useTerrainEditor';

import {
    clampViewport,
    fitViewport,
    panBy,
    type Size,
    toScene,
    type Viewport,
    zoomAt,
    zoomLimits,
} from '@/lib/utils/terrain/viewport';
import { isTyping } from '@/lib/utils/world/is-typing';

const MAX_BACKING_PX = 3072;

const WHEEL_DIVISOR = 500;

const BUTTON_MIDDLE = 1;

interface PointerLike {
    button: number;
    clientX: number;
    clientY: number;
}

interface WheelLike {
    clientX: number;
    clientY: number;
    deltaY: number;
    preventDefault(): void;
}

interface Args {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    scene: Size;
    onChange(v: Viewport): void;
    strokeActive(): boolean;
}

export interface TerrainViewport {
    view: Viewport;
    cssScale: number;
    fit(): void;
    actual(): void;
    zoomBy(factor: number): void;
    refresh(): void;
    toScenePoint(e: { clientX: number; clientY: number; altKey?: boolean }): TerrainPoint;
    gestures: {
        onWheel(e: WheelLike): void;
        panStart(e: PointerLike): boolean;
        panMove(e: PointerLike): boolean;
        panEnd(e: PointerLike): boolean;
    };
    spaceHeld: boolean;
}

const currentDpr = () =>
    typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;

export function useTerrainViewport({
    canvasRef: canvasRefArg,
    scene,
    onChange,
    strokeActive,
}: Args): TerrainViewport {
    const [view, setViewState] = useState<Viewport>(() =>
        fitViewport(scene, scene)
    );

    const [spaceHeld, setSpaceHeld] = useState(false);

    const [canvasRef] = useState(() => canvasRefArg);

    const viewRef = useRef(view);

    const canvasSize = useRef<Size>({ w: scene.w, h: scene.h });

    const dpr = useRef(1);

    const [cssRatio, setCssRatio] = useState(1);

    const userZoomed = useRef(false);

    const panning = useRef<{ x: number; y: number } | null>(null);

    const spaceRef = useRef(false);

    const onChangeRef = useRef(onChange);

    const strokeRef = useRef(strokeActive);

    const sceneRef = useRef(scene);

    const onWheelRef = useRef<(e: WheelLike) => void>(() => undefined);

    useLayoutEffect(() => {
        onChangeRef.current = onChange;
        strokeRef.current = strokeActive;
        sceneRef.current = scene;
    });

    const commit = useCallback((v: Viewport) => {
        viewRef.current = v;
        setViewState(v);
        onChangeRef.current(v);
    }, []);

    const limits = () =>
        zoomLimits(
            fitViewport(sceneRef.current, canvasSize.current),
            dpr.current
        );

    const refresh = useCallback(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();

        const ratio = currentDpr();

        const cssW = rect.width || sceneRef.current.w;

        const cssH = rect.height || sceneRef.current.h;

        const cap = Math.min(
            1,
            MAX_BACKING_PX / (Math.max(cssW, cssH) * ratio)
        );

        const next = {
            w: Math.max(1, Math.round(cssW * ratio * cap)),
            h: Math.max(1, Math.round(cssH * ratio * cap)),
        };

        const prev = canvasSize.current;

        const old = viewRef.current;

        dpr.current = ratio * cap;
        setCssRatio(ratio * cap);
        canvasSize.current = next;

        if (canvas.width !== next.w) canvas.width = next.w;

        if (canvas.height !== next.h) canvas.height = next.h;

        if (!userZoomed.current) {
            commit(fitViewport(sceneRef.current, next));

            return;
        }

        const centre = toScene(old, { x: prev.w / 2, y: prev.h / 2 });

        commit({
            zoom: old.zoom,
            x: centre.x - next.w / 2 / old.zoom,
            y: centre.y - next.h / 2 / old.zoom,
        });
    }, [canvasRef, commit]);

    const refreshRef = useRef(refresh);

    useLayoutEffect(() => {
        refreshRef.current = refresh;
    });

    useLayoutEffect(() => {
        refreshRef.current();

        const canvas = canvasRef.current;

        if (!canvas || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(() => refreshRef.current());

        observer.observe(canvas);

        return () => observer.disconnect();
    }, [canvasRef]);

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;

        let stop = () => {};

        const watch = () => {
            const query = window.matchMedia(
                `(resolution: ${currentDpr()}dppx)`
            );

            const onChange = () => {
                refreshRef.current();
                watch();
            };

            query.addEventListener('change', onChange, { once: true });
            stop = () => query.removeEventListener('change', onChange);
        };

        watch();

        return () => stop();
    }, []);

    const sceneW = scene.w;

    const sceneH = scene.h;

    useEffect(() => {
        userZoomed.current = false;
        refreshRef.current();
    }, [sceneW, sceneH]);

    const anchorOf = (e: { clientX: number; clientY: number }) => {
        const canvas = canvasRef.current;

        const rect = canvas?.getBoundingClientRect();

        const sx = rect?.width ? canvasSize.current.w / rect.width : 1;

        const sy = rect?.height ? canvasSize.current.h / rect.height : 1;

        return {
            x: (e.clientX - (rect?.left ?? 0)) * sx,
            y: (e.clientY - (rect?.top ?? 0)) * sy,
        };
    };

    const apply = (v: Viewport) => {
        userZoomed.current = true;
        commit(clampViewport(v, sceneRef.current, canvasSize.current));
    };

    const centre = () => ({
        x: canvasSize.current.w / 2,
        y: canvasSize.current.h / 2,
    });

    const zoomBy = (factor: number) =>
        apply(zoomAt(viewRef.current, centre(), factor, limits()));

    const fit = () => {
        userZoomed.current = false;
        commit(fitViewport(sceneRef.current, canvasSize.current));
    };

    const actual = () => {
        const v = viewRef.current;

        apply(zoomAt(v, centre(), dpr.current / v.zoom, limits()));
    };

    const onWheel = (e: WheelLike) => {
        e.preventDefault();
        apply(
            zoomAt(
                viewRef.current,
                anchorOf(e),
                2 ** (-e.deltaY / WHEEL_DIVISOR),
                limits()
            )
        );
    };

    useLayoutEffect(() => {
        onWheelRef.current = onWheel;
    });

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const handler = (e: WheelEvent) => onWheelRef.current(e);

        canvas.addEventListener('wheel', handler, { passive: false });

        return () => canvas.removeEventListener('wheel', handler);
    }, [canvasRef]);

    useEffect(() => {
        const set = (held: boolean) => {
            spaceRef.current = held;
            setSpaceHeld(held);
        };

        const down = (e: KeyboardEvent) => {
            if (e.code !== 'Space' || isTyping(e.target) || strokeRef.current())
                return;

            e.preventDefault();
            set(true);
        };

        const up = (e: KeyboardEvent) => {
            if (e.code === 'Space') set(false);
        };

        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);

        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
        };
    }, []);

    const panStart = (e: PointerLike) => {
        if (strokeRef.current()) return false;

        if (e.button !== BUTTON_MIDDLE && !(e.button === 0 && spaceRef.current))
            return false;

        panning.current = { x: e.clientX, y: e.clientY };

        return true;
    };

    const panMove = (e: PointerLike) => {
        const last = panning.current;

        if (!last) return false;

        const rect = canvasRef.current?.getBoundingClientRect();

        const sx = rect?.width ? canvasSize.current.w / rect.width : 1;

        const sy = rect?.height ? canvasSize.current.h / rect.height : 1;

        panning.current = { x: e.clientX, y: e.clientY };

        apply(
            panBy(
                viewRef.current,
                (e.clientX - last.x) * sx,
                (e.clientY - last.y) * sy
            )
        );

        return true;
    };

    const panEnd = () => {
        const was = panning.current !== null;

        panning.current = null;

        return was;
    };

    return {
        view,
        cssScale: view.zoom / cssRatio,
        fit,
        actual,
        zoomBy,
        refresh,
        toScenePoint: (e) => {
            const point = toScene(viewRef.current, anchorOf(e));

            return e.altKey ? { ...point, alt: true } : point;
        },
        gestures: { onWheel, panStart, panMove, panEnd },
        spaceHeld,
    };
}
