import { cameraBounds, containZoom, type Frame, lockedZoom, type Size } from '@/lib/utils/battle/camera/camera';

const FIT_ZOOM_BOUNDS = { min: 1, max: 3 };

interface Look {
    /** What the screen has room for. */
    avail: Size;
    /** The map at zoom 1. */
    content: Size;
    /** Gap kept between the map and the left and right edges. */
    pad: number;
    /** The DM may zoom out until the whole map is seen. */
    isDM: boolean;
}

const withFloor = (bounds: Frame['bounds'], { avail, content, pad, isDM }: Look): Frame['bounds'] =>
    isDM ? { ...bounds, min: Math.min(1, containZoom(avail, content, pad)) } : bounds;

/** A map that fills the screen by itself; `crop` = what of it is off the screen can be reached by a pan. */
export function fitFrame(look: Look, box: Size, crop: boolean): Frame {
    const { avail, content, pad } = look;

    return {
        avail: box,
        content,
        bounds: withFloor(FIT_ZOOM_BOUNDS, look),
        inset: crop
            ? {
                  width: Math.max(0, (box.width - avail.width) / 2),
                  height: Math.max(0, (content.height - avail.height) / 2),
              }
            : undefined,
        pad,
    };
}

/** A map too large for its cells to be read at zoom 1: the camera works at the zoom that makes a cell `focusPx` wide. */
export function cameraFrame(look: Look, fitCell: number, focusPx: number): Frame {
    const { avail, content, pad } = look;

    return {
        avail,
        content,
        bounds: withFloor(cameraBounds(fitCell, focusPx), look),
        focusZoom: Math.max(1, focusPx / fitCell),
        pad,
        snapPx: focusPx,
    };
}

/** The window of a player who sees `cells` cells around the hero, at one zoom only. */
export function lockedFrame({ avail, content, pad }: Omit<Look, 'isDM'>, fitCell: number, cells: number): Frame {
    const zoom = lockedZoom(avail, fitCell, cells);

    return { avail, content, bounds: { min: zoom, max: zoom }, focusZoom: zoom, pad };
}
