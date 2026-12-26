import type { Frame } from './camera';

import { clamp } from '@/lib/utils/common/clamp';
import { type Camera, ORIGIN, type Point, toContent } from '@/lib/utils/common/geometry/camera';

const unit = (v: number) => clamp(v, 0, 1);

export function minimapViewport(
    cam: Camera,
    frame: Frame
): { x: number; y: number; w: number; h: number } {
    const { avail, content } = frame;

    const from = toContent(cam, ORIGIN);

    const to = toContent(cam, { x: avail.width, y: avail.height });

    const x0 = unit(from.x / content.width);

    const y0 = unit(from.y / content.height);

    const x1 = unit(to.x / content.width);

    const y1 = unit(to.y / content.height);

    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function minimapPointToContent(
    nx: number,
    ny: number,
    frame: Frame
): Point {
    return { x: nx * frame.content.width, y: ny * frame.content.height };
}
