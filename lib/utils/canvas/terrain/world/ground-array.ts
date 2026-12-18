import { WORLD_GROUND_LAYER_SIZE, WORLD_GROUND_LAYERS } from '@/lib/constants/terrain/world-channels';

export interface GroundArray {
    texture: WebGLTexture;
    /** Uploads the layers present in `images` (keyed by file name); layers never loaded stay neutral grey. */
    set(images: Map<string, TexImageSource>): void;
    bind(unit: number): void;
    dispose(): void;
}

const SIZE = WORLD_GROUND_LAYER_SIZE;

const LEVELS = Math.floor(Math.log2(SIZE)) + 1;

export function createGroundArray(gl: WebGL2RenderingContext): GroundArray {
    const texture = gl.createTexture();

    if (!texture) throw new Error('terrain: createTexture failed');

    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, LEVELS, gl.RGBA8, SIZE, SIZE, WORLD_GROUND_LAYERS.length);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const filled = new Set<number>();

    const greyed: Record<number, true> = {};

    let grey: Uint8Array | null = null;

    let scratch: HTMLCanvasElement | null = null;

    function upload(layer: number, src: TexImageSource | Uint8Array): void {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);

        if (src instanceof Uint8Array) {
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);

            return;
        }

        scratch ??= document.createElement('canvas');
        scratch.width = SIZE;
        scratch.height = SIZE;

        const ctx = scratch.getContext('2d');

        if (!ctx) return;

        ctx.drawImage(src as CanvasImageSource, 0, 0, SIZE, SIZE);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
    }

    function set(images: Map<string, TexImageSource>): void {
        let changed = false;

        WORLD_GROUND_LAYERS.forEach((name, layer) => {
            const src = images.get(name);

            if (!src) return;

            upload(layer, src);
            filled.add(layer);
            changed = true;
        });

        WORLD_GROUND_LAYERS.forEach((_, layer) => {
            if (filled.has(layer) || layer in greyed) return;

            grey ??= new Uint8Array(SIZE * SIZE * 4).fill(200);
            upload(layer, grey);
            greyed[layer] = true;
            changed = true;
        });

        grey = null;

        if (changed) {
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
            gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        }
    }

    function bind(unit: number): void {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    }

    return {
        texture,
        set,
        bind,
        dispose: () => gl.deleteTexture(texture),
    };
}
