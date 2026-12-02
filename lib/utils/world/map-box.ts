import { fitBox } from '@/lib/utils/world/geometry';

type Size = { width: number; height: number };

export interface MapBoxLayout {
    box: ReturnType<typeof fitBox>;
    crop?: { x: number; y: number };
    minZoom: number;
}

export function mapBoxLayout(
    size: Size,
    aspect: number,
    cover: boolean
): MapBoxLayout {
    const box = fitBox(size, aspect, cover);

    const crop = cover
        ? { x: Math.max(0, -box.left), y: Math.max(0, -box.top) }
        : undefined;

    const minZoom =
        cover && box.width > 0 && size.height > 0
            ? Math.min(1, size.width / box.width, size.height / box.height)
            : 1;

    return { box, crop, minZoom };
}

type Rect = { left: number; right: number; top: number; bottom: number };

export function visibleMapRect(
    sheet: Rect & { width: number; height: number },
    view: { zoom: number; offset: { x: number; y: number } },
    clip: Rect | null
): Rect {
    if (!clip) return sheet;

    const { zoom, offset } = view;

    return {
        left: Math.max(clip.left, sheet.left + offset.x),
        right: Math.min(clip.right, sheet.left + offset.x + sheet.width * zoom),
        top: Math.max(clip.top, sheet.top + offset.y),
        bottom: Math.min(
            clip.bottom,
            sheet.top + offset.y + sheet.height * zoom
        ),
    };
}

export const rectContains = (r: Rect, x: number, y: number) =>
    x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
