import type { CloudMotion } from './cloud-motion';
import { cloudTexture } from './cloud-texture';
import { fadeProgress,FOG_FADE_MS, type FogPainter } from './fog-canvas';
import { type At, carve, drawReveal } from './reveal-carve';
import {
    createRevealMaskCache,
    type MaskPair,
    type RevealMask,
} from './reveal-mask';

import type { RevealShape } from '@/types/world';

interface View {
    zoom: number;
    offset: { x: number; y: number };
}

export interface WorldFogPainterParams {
    ctx: CanvasRenderingContext2D;
    shapes: RevealShape[];
    radius: number;
    box: { width: number; height: number };
    crop: { x: number; y: number };
    cropped: boolean;
    paint: { width: number; height: number };
    pixels: { w: number; h: number; sx: number; sy: number };
    still: boolean;
    fill: string;
    getView: () => View;
    motion: CloudMotion | null;
    masks: MaskPair | null;
    reveal: { first: number; start: number } | null;
    onRevealDone: (reveal: { first: number; start: number } | null) => void;
    start: number;
}

interface CloudLayer {
    ctx: CanvasRenderingContext2D;
    cloud: HTMLCanvasElement;
    living: boolean;
    still: boolean;
    now: number;
    paint: { width: number; height: number };
    art: { left: number; top: number; width: number; height: number };
}

function drawCloud(layer: CloudLayer) {
    const { ctx, cloud, living, still, now, paint, art } = layer;

    const scale =
        Math.max(paint.width / cloud.width, paint.height / cloud.height) * 1.28;

    const width = cloud.width * scale;

    const height = cloud.height * scale;

    const cloudLeft = (paint.width - width) / 2;

    const cloudTop = (paint.height - height) / 2;

    const frozen = still || living;

    const driftX = frozen ? 0 : Math.sin(now / 4100) * paint.width * 0.105;

    const driftY = frozen ? 0 : Math.cos(now / 5300) * paint.height * 0.105;

    ctx.save();
    ctx.beginPath();
    ctx.rect(art.left, art.top, art.width, art.height);
    ctx.clip();
    ctx.drawImage(cloud, cloudLeft + driftX, cloudTop + driftY, width, height);

    if (!living && !still) {
        ctx.globalAlpha = 0.35;
        ctx.drawImage(
            cloud,
            cloudLeft - driftX * 0.7,
            cloudTop - driftY * 0.8,
            width,
            height
        );
    }

    ctx.restore();
}

/** The moving clouds, or a still picture of them while they cannot be rendered. */
function createCloudSource(motion: CloudMotion | null, still: boolean) {
    let texture: HTMLCanvasElement | null | undefined;

    return (now: number): { cloud: HTMLCanvasElement | null; living: boolean } => {
        if (motion?.render(still ? 0 : now / 1000)) return { cloud: motion.canvas, living: true };

        if (texture === undefined) texture = cloudTexture();

        return { cloud: texture, living: false };
    };
}

export function createWorldFogPainter(p: WorldFogPainterParams): FogPainter {
    const { ctx, shapes, radius, box, crop, cropped, paint, pixels, still } = p;

    const { sx, sy, w, h } = pixels;

    const fresh = p.reveal?.first ?? shapes.length;

    const cache = p.masks
        ? createRevealMaskCache({
              masks: p.masks,
              shapes,
              fresh,
              box,
              crop,
              pixels,
          })
        : null;

    const cloudAt = createCloudSource(p.motion, still);

    const paintCloud = (
        progress: number,
        now: number,
        geometry: { z: number; o: { x: number; y: number }; r: number },
        art: CloudLayer['art']
    ) => {
        const { cloud, living } = cloudAt(now);

        const current: RevealMask | null =
            cloud && p.masks && cache
                ? cache.ensure(progress, geometry.z, geometry.o, geometry.r)
                : null;

        if (!cloud || !p.masks || !current || !cache) return false;

        drawCloud({
            ctx,
            cloud,
            living,
            still,
            now,
            paint,
            art,
        });

        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(
            p.masks.feathered,
            current.gutter + cache.padX - (geometry.o.x - current.x) * sx,
            current.gutter + cache.padY - (geometry.o.y - current.y) * sy,
            w,
            h,
            0,
            0,
            paint.width,
            paint.height
        );

        return true;
    };

    const draw = (progress: number, now: number) => {
        const { zoom: z, offset: o } = p.getView();

        const r = radius * box.width * z;

        const at: At = (x, y) => [
            x * box.width * z + o.x - crop.x,
            y * box.height * z + o.y - crop.y,
        ];

        const art = {
            left: o.x - crop.x,
            top: o.y - crop.y,
            width: box.width * z,
            height: box.height * z,
        };

        ctx.setTransform(sx, 0, 0, sy, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, paint.width, paint.height);

        if (cropped && paintCloud(progress, now, { z, o, r }, art)) return;

        ctx.fillStyle = p.fill;

        if (cropped) ctx.fillRect(art.left, art.top, art.width, art.height);
        else ctx.fillRect(0, 0, paint.width, paint.height);

        ctx.globalCompositeOperation = 'destination-out';
        drawReveal(
            ctx,
            { shapes, fresh, progress, smooth: cropped, radius: r, at },
            carve
        );
    };

    const drift = !still && cropped && !!cache?.available;

    const progressAt = (now: number) =>
        p.reveal ? fadeProgress(now, p.reveal.start, FOG_FADE_MS) : 1;

    draw(progressAt(p.start), p.start);

    return {
        animate: progressAt(p.start) < 1 || drift,
        paint: (now) => {
            const progress = progressAt(now);

            draw(progress, now);

            if (progress === 1) p.onRevealDone(p.reveal);

            return !(progress === 1 && !drift);
        },
    };
}
