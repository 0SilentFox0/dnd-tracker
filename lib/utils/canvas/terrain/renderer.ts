import { stampVariants } from '@/lib/constants/terrain';
import {
    bindUnit,
    createProgram,
    createTexture,
    getGl2,
    type Program,
    uploadImage,
} from '@/lib/utils/canvas/terrain/gl';
import {
    FULLSCREEN_VS,
    LAYER_FS,
    STAMP_FS,
    STAMP_VS,
} from '@/lib/utils/canvas/terrain/shaders';
import {
    buildLayerUniforms,
    type LayerUniform,
    type LayerUniforms,
} from '@/lib/utils/canvas/terrain/uniforms';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MaterialId, TerrainScene, TerrainStamp } from '@/types/terrain';

export interface TerrainView {
    x: number;
    y: number;
    zoom: number;
}

export interface TerrainRenderer {
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>): void;
    uploadMasks(set: MaskSet, dirty?: DirtyRect | null): void;
    setStamps(stamps: TerrainStamp[], images: Map<string, TexImageSource>): void;
    draw(view: TerrainView): void;
    setBuildings(instances: Float32Array, roofs: Map<MaterialId, TexImageSource>): void;
    readPixels(w: number, h: number): ImageData;
    dispose(): void;
}

const MASK_UNIT = 0;

const TEX_UNIT = 1;

const ATLAS_UNIT = 2;

const ATLAS_WIDTH = 2048;

const ATLAS_MAX_HEIGHT = 4096;

const STAMP_STRIDE = 12;

interface AtlasEntry {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    w: number;
    h: number;
}

function sourceSize(src: TexImageSource): { w: number; h: number } {
    const s = src as { naturalWidth?: number; naturalHeight?: number; width: number; height: number };

    return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height };
}

export function createTerrainRenderer(canvas: HTMLCanvasElement): TerrainRenderer | null {
    const ctx0 = getGl2(canvas);

    if (!ctx0) return null;

    const gl: WebGL2RenderingContext = ctx0;

    let layerProg: Program;

    let stampProg: Program;

    try {
        layerProg = createProgram(gl, FULLSCREEN_VS, LAYER_FS);
        stampProg = createProgram(gl, STAMP_VS, STAMP_FS);
    } catch {
        return null;
    }

    const triVao = gl.createVertexArray();

    gl.bindVertexArray(triVao);

    const triBuf = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, triBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const pLoc = gl.getAttribLocation(layerProg.program, 'p');

    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);

    const stampVao = gl.createVertexArray();

    gl.bindVertexArray(stampVao);

    const cornerBuf = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    const cornerLoc = gl.getAttribLocation(stampProg.program, 'corner');

    gl.enableVertexAttribArray(cornerLoc);
    gl.vertexAttribPointer(cornerLoc, 2, gl.FLOAT, false, 0, 0);

    const instBuf = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);

    (['iA', 'iB', 'iUv'] as const).forEach((name, i) => {
        const loc = gl.getAttribLocation(stampProg.program, name);

        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STAMP_STRIDE * 4, i * 16);
        gl.vertexAttribDivisor(loc, 1);
    });

    gl.bindVertexArray(null);

    let scene: TerrainScene | null = null;

    let uniforms: LayerUniforms | null = null;

    const surfaceTextures = new Map<string, WebGLTexture>();

    const blank = createTexture(gl, { repeat: true });

    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([200, 200, 200, 255]),
    );

    const maskTextures: WebGLTexture[] = [];

    let maskSize = { w: 0, h: 0 };

    let atlasTex: WebGLTexture | null = null;

    let stampData = new Float32Array(0);

    let stampCount = 0;

    function setScene(next: TerrainScene, textures: Map<string, TexImageSource>): void {
        scene = next;
        uniforms = buildLayerUniforms(next);

        for (const [key, src] of textures) {
            let tex = surfaceTextures.get(key);

            if (!tex) {
                tex = createTexture(gl, { repeat: true, mipmap: true });
                surfaceTextures.set(key, tex);
            }

            uploadImage(gl, tex, src, { mipmap: true });
        }
    }

    function uploadMasks(set: MaskSet, dirty?: DirtyRect | null): void {
        const g = gl;

        const resized = set.w !== maskSize.w || set.h !== maskSize.h;

        set.data.forEach((data, i) => {
            let tex = maskTextures[i];

            const fresh = !tex || resized;

            if (!tex) {
                tex = createTexture(g);
                maskTextures[i] = tex;
            }

            g.bindTexture(g.TEXTURE_2D, tex);

            const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

            if (fresh || !dirty) {
                g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, set.w, set.h, 0, g.RGBA, g.UNSIGNED_BYTE, bytes);

                return;
            }

            const x0 = Math.max(0, dirty.x0);

            const y0 = Math.max(0, dirty.y0);

            const w = Math.min(set.w, dirty.x1) - x0;

            const h = Math.min(set.h, dirty.y1) - y0;

            if (w <= 0 || h <= 0) return;

            g.pixelStorei(g.UNPACK_ROW_LENGTH, set.w);
            g.pixelStorei(g.UNPACK_SKIP_PIXELS, x0);
            g.pixelStorei(g.UNPACK_SKIP_ROWS, y0);
            g.texSubImage2D(g.TEXTURE_2D, 0, x0, y0, w, h, g.RGBA, g.UNSIGNED_BYTE, bytes);
            g.pixelStorei(g.UNPACK_ROW_LENGTH, 0);
            g.pixelStorei(g.UNPACK_SKIP_PIXELS, 0);
            g.pixelStorei(g.UNPACK_SKIP_ROWS, 0);
        });

        maskSize = { w: set.w, h: set.h };
    }

    function setStamps(stamps: TerrainStamp[], images: Map<string, TexImageSource>): void {
        if (!scene) return;

        const style = scene.style;

        const names = stamps.map((s) => stampVariants(style, s.t)[s.v] ?? null);

        const atlas = document.createElement('canvas');

        atlas.width = ATLAS_WIDTH;

        const entries = new Map<string, AtlasEntry>();

        let cx = 0;

        let cy = 0;

        let rowH = 0;

        const placed: { name: string; x: number; y: number; src: TexImageSource }[] = [];

        for (const name of new Set(names)) {
            const src = name ? images.get(name) : undefined;

            if (!name || !src) continue;

            const { w, h } = sourceSize(src);

            if (cx + w + 2 > ATLAS_WIDTH) {
                cx = 0;
                cy += rowH + 2;
                rowH = 0;
            }

            if (cy + h > ATLAS_MAX_HEIGHT) continue;

            placed.push({ name, x: cx, y: cy, src });
            entries.set(name, { u0: cx, v0: cy, u1: cx + w, v1: cy + h, w, h });
            cx += w + 2;
            rowH = Math.max(rowH, h);
        }

        const atlasH = Math.max(1, cy + rowH);

        atlas.height = atlasH;

        const ctx = atlas.getContext('2d');

        if (ctx) placed.forEach((p) => ctx.drawImage(p.src as CanvasImageSource, p.x, p.y));

        const order = stamps
            .map((s, i) => ({ s, name: names[i] }))
            .filter((e): e is { s: TerrainStamp; name: string } => !!e.name && entries.has(e.name))
            .sort((a, b) => a.s.y - b.s.y);

        const data = new Float32Array(order.length * STAMP_STRIDE);

        order.forEach(({ s, name }, i) => {
            const e = entries.get(name);

            if (!e) return;

            const o = i * STAMP_STRIDE;

            data.set(
                [
                    s.x,
                    s.y,
                    e.w * s.s,
                    e.h * s.s,
                    s.r,
                    s.f ? 1 : 0,
                    0,
                    0,
                    e.u0 / ATLAS_WIDTH,
                    e.v0 / atlasH,
                    e.u1 / ATLAS_WIDTH,
                    e.v1 / atlasH,
                ],
                o,
            );
        });

        stampData = data;
        stampCount = order.length;

        const g = gl;

        if (!atlasTex) atlasTex = createTexture(g);

        if (stampCount > 0) uploadImage(g, atlasTex, atlas, { premultiply: true });

        g.bindBuffer(g.ARRAY_BUFFER, instBuf);
        g.bufferData(g.ARRAY_BUFFER, stampData, g.DYNAMIC_DRAW);
    }

    function setLayerUniforms(
        l: Pick<LayerUniform, 'palette' | 'edge' | 'shadow'> & { channel?: number },
        isBase: boolean,
    ): void {
        const g = gl;

        const u = layerProg.uniform.bind(layerProg);

        g.uniform3fv(u('uPal0'), l.palette.subarray(0, 3));
        g.uniform3fv(u('uPal1'), l.palette.subarray(3, 6));
        g.uniform3fv(u('uPal2'), l.palette.subarray(6, 9));
        g.uniform1i(u('uEdge'), l.edge);
        g.uniform1f(u('uShadow'), l.shadow);
        g.uniform1f(u('uBase'), isBase ? 1 : 0);

        const chan = [0, 0, 0, 0];

        if (l.channel !== undefined) chan[l.channel] = 1;

        g.uniform4fv(u('uChan'), chan);
    }

    function bindSurface(key: string): void {
        bindUnit(gl, TEX_UNIT, surfaceTextures.get(key) ?? blank);
    }

    function render(w: number, h: number, view: TerrainView): void {
        const g = gl;

        if (!scene || !uniforms) return;

        g.viewport(0, 0, w, h);
        g.clearColor(0, 0, 0, 0);
        g.clear(g.COLOR_BUFFER_BIT);
        g.enable(g.BLEND);
        g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);

        g.useProgram(layerProg.program);
        g.bindVertexArray(triVao);

        const u = layerProg.uniform.bind(layerProg);

        g.uniform1i(u('uMask'), MASK_UNIT);
        g.uniform1i(u('uTex'), TEX_UNIT);
        g.uniform1f(u('uStyle'), scene.style === 'ink' ? 1 : 0);
        g.uniform1f(u('uSeed'), scene.seed % 97);
        g.uniform2f(u('uScene'), scene.size.w, scene.size.h);
        g.uniform3f(u('uView'), view.x, view.y, view.zoom);
        g.uniform2f(u('uOut'), w, h);

        setLayerUniforms(uniforms.base, true);
        bindSurface(uniforms.base.textureKey);
        bindUnit(g, MASK_UNIT, maskTextures[0] ?? blank);
        g.drawArrays(g.TRIANGLES, 0, 3);

        for (const layer of uniforms.layers) {
            const mask = maskTextures[layer.maskUnit];

            if (!mask) continue;

            setLayerUniforms(layer, false);
            bindSurface(layer.textureKey);
            bindUnit(g, MASK_UNIT, mask);
            g.drawArrays(g.TRIANGLES, 0, 3);
        }

        if (stampCount > 0 && atlasTex) {
            g.useProgram(stampProg.program);
            g.bindVertexArray(stampVao);
            g.uniform1i(stampProg.uniform('uAtlas'), ATLAS_UNIT);
            g.uniform3f(stampProg.uniform('uView'), view.x, view.y, view.zoom);
            g.uniform2f(stampProg.uniform('uOut'), w, h);
            bindUnit(g, ATLAS_UNIT, atlasTex);
            g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, stampCount);
        }

        g.bindVertexArray(null);
        g.activeTexture(g.TEXTURE0);
    }

    function draw(view: TerrainView): void {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        render(canvas.width, canvas.height, view);
    }

    function readPixels(w: number, h: number): ImageData {
        const g = gl;

        if (!scene) throw new Error('terrain: readPixels before setScene');

        const max = g.getParameter(g.MAX_TEXTURE_SIZE) as number;

        if (w > max || h > max) throw new Error('terrain: bake size exceeds MAX_TEXTURE_SIZE');

        const tex = createTexture(g);

        g.bindTexture(g.TEXTURE_2D, tex);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);

        const fbo = g.createFramebuffer();

        g.bindFramebuffer(g.FRAMEBUFFER, fbo);
        g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);

        render(w, h, { x: 0, y: 0, zoom: w / scene.size.w });

        const raw = new Uint8ClampedArray(w * h * 4);

        g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, raw);
        g.bindFramebuffer(g.FRAMEBUFFER, null);
        g.deleteFramebuffer(fbo);
        g.deleteTexture(tex);

        const row = w * 4;

        const flipped = new Uint8ClampedArray(raw.length);

        for (let y = 0; y < h; y++) {
            flipped.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
        }

        return new ImageData(flipped, w, h);
    }

    function dispose(): void {
        const g = gl;

        surfaceTextures.forEach((t) => g.deleteTexture(t));
        surfaceTextures.clear();
        maskTextures.forEach((t) => g.deleteTexture(t));
        maskTextures.length = 0;

        if (atlasTex) g.deleteTexture(atlasTex);

        g.deleteTexture(blank);
        g.deleteBuffer(triBuf);
        g.deleteBuffer(cornerBuf);
        g.deleteBuffer(instBuf);
        g.deleteVertexArray(triVao);
        g.deleteVertexArray(stampVao);
        g.deleteProgram(layerProg.program);
        g.deleteProgram(stampProg.program);
        g.getExtension('WEBGL_lose_context')?.loseContext();
    }

    return {
        setScene,
        uploadMasks,
        setStamps,
        draw,
        setBuildings: () => {},
        readPixels,
        dispose,
    };
}
