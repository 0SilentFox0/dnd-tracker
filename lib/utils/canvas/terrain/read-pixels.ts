import { createTexture } from '@/lib/utils/canvas/terrain/gl';

function createTarget(gl: WebGL2RenderingContext, w: number, h: number) {
    const tex = createTexture(gl);

    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fbo = gl.createFramebuffer();

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    return {
        fbo,
        release() {
            gl.deleteFramebuffer(fbo);
            gl.deleteTexture(tex);
        },
    };
}

/** Pixels of a frame, top row first. GL keeps the bottom row first; the GPU turns the finished frame over, so shaders and pixels stay as on screen. */
export function readFramePixels(
    gl: WebGL2RenderingContext,
    w: number,
    h: number,
    renderInto: () => void
): ImageData {
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;

    if (w > max || h > max) throw new Error('terrain: bake size exceeds MAX_TEXTURE_SIZE');

    const frame = createTarget(gl, w, h);

    renderInto();

    const flipped = createTarget(gl, w, h);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, h, w, 0, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    frame.release();

    const pixels = new Uint8ClampedArray(w * h * 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, flipped.fbo);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    flipped.release();

    return new ImageData(pixels, w, h);
}
