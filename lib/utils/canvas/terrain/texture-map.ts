import { createTexture, uploadImage } from '@/lib/utils/canvas/terrain/gl';

/** One light grey texel: stands in for a texture that is still loading. */
export function createBlankTexture(gl: WebGL2RenderingContext): WebGLTexture {
    const blank = createTexture(gl, { repeat: true });

    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));

    return blank;
}

export interface TextureMap {
    readonly blank: WebGLTexture;
    get(key: string): WebGLTexture | undefined;
    /** Uploads the images over the textures of the same keys; the other textures stay. */
    upload(images: Iterable<[string, TexImageSource]>): void;
    dispose(): void;
}

/** Tiling textures by file name. */
export function createTextureMap(gl: WebGL2RenderingContext): TextureMap {
    const textures = new Map<string, WebGLTexture>();

    const blank = createBlankTexture(gl);

    return {
        blank,
        get: (key) => textures.get(key),
        upload(images) {
            for (const [key, src] of images) {
                let tex = textures.get(key);

                if (!tex) {
                    tex = createTexture(gl, { repeat: true, mipmap: true });
                    textures.set(key, tex);
                }

                uploadImage(gl, tex, src, { mipmap: true });
            }
        },
        dispose() {
            textures.forEach((t) => gl.deleteTexture(t));
            textures.clear();
            gl.deleteTexture(blank);
        },
    };
}
