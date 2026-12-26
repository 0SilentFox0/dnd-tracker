'use client';

import {
    type RefObject,
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { DRAG_THRESHOLD, usePanPinch } from './usePanPinch';

import {
    aimCamera,
    type Camera,
    type CameraLimits,
    IDENTITY,
    panCamera,
    pinchCamera,
    type SheetBounds,
    sheetLimits,
    wheelFactor,
    wheelSwipe,
    zoomCamera,
} from '@/lib/utils/common/geometry/camera';

const DEFAULT_MIN_ZOOM = 1;

const DEFAULT_MAX_ZOOM = 3;

export { DRAG_THRESHOLD };

export interface ViewportOptions {
    panLocked?: boolean;
    wheelScrolls?: boolean;
    enabled?: boolean;
    containerRef?: RefObject<HTMLDivElement | null>;
    minZoom?: number;
    maxZoom?: number;
    crop?: SheetBounds['crop'];
}

type Sheet = Pick<DOMRect, 'width' | 'height'>;

/** A point of the sheet by its share of each side; the middle by default. */
const pointOf = (sheet: Sheet | undefined, nx = 0.5, ny = 0.5) => ({
    x: nx * (sheet?.width ?? 0),
    y: ny * (sheet?.height ?? 0),
});

/** A sheet that fills the screen exactly has nowhere to go */
function pinchStep(
    view: Camera,
    step: Parameters<typeof pinchCamera>[1],
    limits: CameraLimits,
    cropped: boolean
): Camera {
    const next = pinchCamera(view, step, limits);

    return next.zoom > 1 || cropped ? next : zoomCamera(view, step.factor, step.at, limits);
}

/** The zoom range and crop as the handlers read them: in a ref, so the handlers stay stable */
function useSheetBounds(
    minZoom: number,
    maxZoom: number,
    crop: SheetBounds['crop']
) {
    const bounds = useRef<SheetBounds>({ min: minZoom, max: maxZoom });

    const cropX = crop?.x ?? 0;

    const cropY = crop?.y ?? 0;

    const cropped = !!crop;

    useLayoutEffect(() => {
        bounds.current = {
            min: minZoom,
            max: maxZoom,
            crop: cropped ? { x: cropX, y: cropY } : undefined,
        };
    }, [minZoom, maxZoom, cropped, cropX, cropY]);

    const limitsOf = useCallback(
        (sheet: Sheet | undefined) =>
            sheetLimits(
                bounds.current,
                sheet?.width ?? 0,
                sheet?.height ?? 0
            ),
        []
    );

    return { bounds, limitsOf };
}

export function useViewport({
    panLocked = false,
    wheelScrolls = false,
    enabled = true,
    containerRef: suppliedRef,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
    crop,
}: ViewportOptions = {}) {
    const [view, setView] = useState<Camera>(IDENTITY);

    const { bounds, limitsOf } = useSheetBounds(minZoom, maxZoom, crop);

    const ownRef = useRef<HTMLDivElement>(null);

    const containerRef = suppliedRef ?? ownRef;

    const panBy = useCallback(
        (dx: number, dy: number, measured?: DOMRect) => {
            const rect =
                measured ?? containerRef.current?.getBoundingClientRect();

            if (!rect) return;

            const { crop } = bounds.current;

            const limits = limitsOf(rect);

            setView((v) =>
                v.zoom > 1 || crop ? panCamera(v, dx, dy, limits) : v
            );
        },
        [bounds, containerRef, limitsOf]
    );

    const gestures = usePanPinch({
        panLocked,
        enabled,
        containerRef,
        onPan: panBy,
        onPinch: ({ factor, mx, my, dmx, dmy }, rect) => {
            const step = { factor, at: { x: mx, y: my }, dx: dmx, dy: dmy };

            setView((v) => pinchStep(v, step, limitsOf(rect), !!bounds.current.crop));
        },
        onWheel: (e, rect) => {
            if (wheelScrolls && view.zoom === 1 && !e.ctrlKey && !e.metaKey)
                return;

            e.preventDefault();

            const swipe = wheelSwipe(e);

            if (swipe) {
                panBy(swipe.x, swipe.y, rect);

                return;
            }

            const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };

            const factor = wheelFactor(e);

            setView((v) => zoomCamera(v, factor, at, limitsOf(rect)));
        },
    });

    const reset = useCallback(() => setView(IDENTITY), []);

    const zoomBy = useCallback(
        (factor: number) => {
            const sheet = containerRef.current?.getBoundingClientRect();

            setView((v) =>
                zoomCamera(v, factor, pointOf(sheet), limitsOf(sheet))
            );
        },
        [containerRef, limitsOf]
    );

    const focusOn = useCallback(
        (nx: number, ny: number, zoom: number) => {
            const sheet = containerRef.current?.getBoundingClientRect();

            setView((v) =>
                aimCamera(
                    pointOf(sheet, nx, ny),
                    pointOf(sheet),
                    Math.max(v.zoom, zoom),
                    limitsOf(sheet)
                )
            );
        },
        [containerRef, limitsOf]
    );

    const rescale = useCallback(
        (k: number) => {
            const rect = containerRef.current?.getBoundingClientRect();

            const { crop, min } = bounds.current;

            const { hold, rest = hold } = limitsOf(rect);

            setView((v) =>
                crop && rect
                    ? (v.zoom > 1 ? hold : rest)({
                          zoom: Math.max(v.zoom, min),
                          x: v.x * k,
                          y: v.y * k,
                      })
                    : { ...v, x: v.x * k, y: v.y * k }
            );
        },
        [bounds, containerRef, limitsOf]
    );

    return {
        zoom: view.zoom,
        offset: { x: view.x, y: view.y },
        containerRef,
        wasDragged: gestures.wasDragged,
        bind: gestures.bind,
        reset,
        zoomBy,
        panBy,
        focusOn,
        rescale,
    };
}
