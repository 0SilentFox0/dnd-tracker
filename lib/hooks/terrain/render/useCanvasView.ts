import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { TerrainView } from '@/lib/utils/canvas/terrain/renderer-types';
import { type Camera, panCamera, showAt, toContent, zoomCamera } from '@/lib/utils/common/geometry/camera';
import { centreOf, fitCamera, sceneLimits, type Size, viewOf } from '@/lib/utils/terrain/viewport';

const MAX_BACKING_PX = 3072;

type ClientPoint = { clientX: number; clientY: number };

interface Args {
    /** Must keep its identity. */
    canvasRef: RefObject<HTMLCanvasElement | null>;
    scene: Size;
    onChange(v: TerrainView): void;
}

const currentDpr = () => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);

/** Backing pixels for a canvas box, and how many of them one CSS pixel takes. */
function backingOf(box: { width: number; height: number }, scene: Size) {
    const cssW = box.width || scene.w;

    const cssH = box.height || scene.h;

    const ratio = currentDpr();

    const cap = Math.min(1, MAX_BACKING_PX / (Math.max(cssW, cssH) * ratio));

    return {
        density: ratio * cap,
        size: { w: Math.max(1, Math.round(cssW * ratio * cap)), h: Math.max(1, Math.round(cssH * ratio * cap)) },
    };
}

/** Where the box is on the page, and how many backing pixels one CSS pixel takes on each side. */
function measureBox(canvas: HTMLCanvasElement | null, backing: Size) {
    const rect = canvas?.getBoundingClientRect();

    return {
        left: rect?.left ?? 0,
        top: rect?.top ?? 0,
        sx: rect?.width ? backing.w / rect.width : 1,
        sy: rect?.height ? backing.h / rect.height : 1,
    };
}

/** Runs `onChange` before the first paint and after every resize of the canvas box. */
function useBoxChange(canvasRef: RefObject<HTMLCanvasElement | null>, onChange: () => void) {
    useLayoutEffect(() => {
        onChange();

        const canvas = canvasRef.current;

        if (!canvas || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(() => onChange());

        observer.observe(canvas);

        return () => observer.disconnect();
    }, [canvasRef, onChange]);
}

function useDensityChange(onChange: () => void) {
    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;

        let stop = () => {};

        const watch = () => {
            const query = window.matchMedia(`(resolution: ${currentDpr()}dppx)`);

            const changed = () => {
                onChange();
                watch();
            };

            query.addEventListener('change', changed, { once: true });
            stop = () => query.removeEventListener('change', changed);
        };

        watch();

        return () => stop();
    }, [onChange]);
}

/**
 * The part of the scene seen through the canvas, in its backing pixels. Follows the box of the canvas and the density
 * of the screen: the whole scene stays in view until the user moves it, then its centre does.
 */
export function useCanvasView({ canvasRef, scene, onChange }: Args) {
    const [initial] = useState(() => fitCamera(scene, scene));

    const [view, setView] = useState<TerrainView>(() => viewOf(initial));

    const [cssRatio, setCssRatio] = useState(1);

    const cameraRef = useRef(initial);

    const backing = useRef<Size>({ w: scene.w, h: scene.h });

    const density = useRef(1);

    const moved = useRef(false);

    const onChangeRef = useRef(onChange);

    const sceneRef = useRef(scene);

    useLayoutEffect(() => {
        onChangeRef.current = onChange;
        sceneRef.current = scene;
    });

    const commit = useCallback((cam: Camera) => {
        const seen = viewOf(cam);

        cameraRef.current = cam;
        setView(seen);
        onChangeRef.current(seen);
    }, []);

    const refresh = useCallback(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const next = backingOf(canvas.getBoundingClientRect(), sceneRef.current);

        const prev = backing.current;

        const old = cameraRef.current;

        density.current = next.density;
        setCssRatio(next.density);
        backing.current = next.size;

        const { w, h } = next.size;

        if (canvas.width !== w) canvas.width = w;

        if (canvas.height !== h) canvas.height = h;

        if (!moved.current) {
            commit(fitCamera(sceneRef.current, next.size));

            return;
        }

        commit(showAt(toContent(old, centreOf(prev)), centreOf(next.size), old.zoom));
    }, [canvasRef, commit]);

    useBoxChange(canvasRef, refresh);
    useDensityChange(refresh);

    const { w: sceneW, h: sceneH } = scene;

    useEffect(() => {
        moved.current = false;
        refresh();
    }, [sceneW, sceneH, refresh]);

    const measure = () => measureBox(canvasRef.current, backing.current);

    const anchorOf = (e: ClientPoint) => {
        const { left, top, sx, sy } = measure();

        return { x: (e.clientX - left) * sx, y: (e.clientY - top) * sy };
    };

    const limits = () => sceneLimits(sceneRef.current, backing.current, density.current);

    const move = (cam: Camera) => {
        moved.current = true;
        commit(cam);
    };

    return {
        view,
        /** Screen CSS pixels in one scene unit. */
        cssScale: view.zoom / cssRatio,
        refresh,
        fit: () => {
            moved.current = false;
            commit(fitCamera(sceneRef.current, backing.current));
        },
        /** Zooms by `factor` around `at`, or around the centre. */
        zoomBy: (factor: number, at?: ClientPoint) => {
            const anchor = at ? anchorOf(at) : centreOf(backing.current);

            move(zoomCamera(cameraRef.current, factor, anchor, limits()));
        },
        /** The zoom factor that brings one scene unit to one CSS pixel. */
        toActual: () => density.current / cameraRef.current.zoom,
        panBy: (dx: number, dy: number) => {
            const { sx, sy } = measure();

            move(panCamera(cameraRef.current, dx * sx, dy * sy, limits()));
        },
        scenePoint: (e: ClientPoint) => toContent(cameraRef.current, anchorOf(e)),
    };
}
