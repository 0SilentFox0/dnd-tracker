import { createTexture } from '@/lib/utils/canvas/terrain/gl';

export function readFramePixels(
    gl: WebGL2RenderingContext,
    w: number,
    h: number,
    renderInto: () => void
): ImageData {
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;

    if (w > max || h > max) throw new Error('terrain: bake size exceeds MAX_TEXTURE_SIZE');

    const tex = createTexture(gl);

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fbo = gl.createFramebuffer();

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    renderInto();

    const raw = new Uint8ClampedArray(w * h * 4);

    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);

    const row = w * 4;

    const flipped = new Uint8ClampedArray(raw.length);

    for (let y = 0; y < h; y++) {
        flipped.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    }

    return new ImageData(flipped, w, h);
}
