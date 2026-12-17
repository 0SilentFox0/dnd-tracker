import { type StampImage, stampImage } from '@/lib/constants/terrain';
import { createBuildingsPass } from '@/lib/utils/canvas/terrain/buildings-pass';
import {
    bindUnit,
    createProgram,
    createTexture,
    getGl2,
    type Program,
    uploadImage,
} from '@/lib/utils/canvas/terrain/gl';
import {
    createPathLayer,
    PATH_FS,
    PATH_VS,
} from '@/lib/utils/canvas/terrain/path-strokes';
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
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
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

    let pathProg: Program;

    try {
        layerProg = createProgram(gl, FULLSCREEN_VS, LAYER_FS);
        stampProg = createProgram(gl, STAMP_VS, STAMP_FS);
        pathProg = createProgram(gl, PATH_VS, PATH_FS);
    } catch {
        return null;
    }

    const buildingsPass = createBuildingsPass(gl);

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

    const pathLayer = createPathLayer(gl, pathProg);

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
        pathLayer.set(next.paths, next.style);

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
        const resized = set.w !== maskSize.w || set.h !== maskSize.h;

        set.data.forEach((data, i) => {
            let tex = maskTextures[i];

            const fresh = !tex || resized;

            if (!tex) {
                tex = createTexture(gl);
                maskTextures[i] = tex;
            }

            gl.bindTexture(gl.TEXTURE_2D, tex);

            const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

            if (fresh || !dirty) {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, set.w, set.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);

                return;
            }

            const x0 = Math.max(0, dirty.x0);

            const y0 = Math.max(0, dirty.y0);

            const w = Math.min(set.w, dirty.x1) - x0;

            const h = Math.min(set.h, dirty.y1) - y0;

            if (w <= 0 || h <= 0) return;

            gl.pixelStorei(gl.UNPACK_ROW_LENGTH, set.w);
            gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
            gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
            gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
            gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
            gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
        });

        maskSize = { w: set.w, h: set.h };
    }

    function setStamps(stamps: TerrainStamp[], images: Map<string, TexImageSource>): void {
        if (!scene) return;

        const style = scene.style;

        const resolved = stamps.map((s) => stampImage(style, s));

        const names = resolved.map((r) => r?.file ?? null);

        const sceneSize = scene.size;

        const cellPx = scene.battle ? scene.size.w / scene.battle.cols : 16;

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
            .map((s, i) => ({ s, name: names[i], cells: resolved[i]?.cells }))
            .filter(
                (e): e is { s: TerrainStamp; name: string; cells: StampImage['cells'] } =>
                    !!e.name && entries.has(e.name),
            )
            .sort((a, b) => a.s.y - b.s.y);

        const data = new Float32Array(order.length * STAMP_STRIDE);

        order.forEach(({ s, name, cells }, i) => {
            const e = entries.get(name);

            if (!e) return;

            const draw = stampDrawSize(e, s.s, sceneSize);

            const o = i * STAMP_STRIDE;

            data.set(
                [
                    s.x,
                    s.y,
                    cells ? cells.cols * cellPx * s.s : draw.w,
                    cells ? cells.rows * cellPx * s.s : draw.h,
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

        if (!atlasTex) atlasTex = createTexture(gl);

        if (stampCount > 0) uploadImage(gl, atlasTex, atlas, { premultiply: true });

        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
        gl.bufferData(gl.ARRAY_BUFFER, stampData, gl.DYNAMIC_DRAW);
    }

    function setLayerUniforms(
        l: Pick<LayerUniform, 'palette' | 'edge' | 'shadow'> & { channel?: number },
        isBase: boolean,
    ): void {
        const u = layerProg.uniform.bind(layerProg);

        gl.uniform3fv(u('uPal0'), l.palette.subarray(0, 3));
        gl.uniform3fv(u('uPal1'), l.palette.subarray(3, 6));
        gl.uniform3fv(u('uPal2'), l.palette.subarray(6, 9));
        gl.uniform1i(u('uEdge'), l.edge);
        gl.uniform1f(u('uShadow'), l.shadow);
        gl.uniform1f(u('uBase'), isBase ? 1 : 0);

        const chan = [0, 0, 0, 0];

        if (l.channel !== undefined) chan[l.channel] = 1;

        gl.uniform4fv(u('uChan'), chan);
    }

    function bindSurface(key: string): void {
        bindUnit(gl, TEX_UNIT, surfaceTextures.get(key) ?? blank);
    }

    function render(w: number, h: number, view: TerrainView): void {
        if (!scene || !uniforms) return;

        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        gl.useProgram(layerProg.program);
        gl.bindVertexArray(triVao);

        const u = layerProg.uniform.bind(layerProg);

        gl.uniform1i(u('uMask'), MASK_UNIT);
        gl.uniform1i(u('uTex'), TEX_UNIT);
        gl.uniform1f(u('uStyle'), scene.style === 'ink' ? 1 : 0);
        gl.uniform1f(u('uSeed'), scene.seed % 97);
        gl.uniform2f(u('uScene'), scene.size.w, scene.size.h);
        gl.uniform3f(u('uView'), view.x, view.y, view.zoom);
        gl.uniform2f(u('uOut'), w, h);

        setLayerUniforms(uniforms.base, true);
        bindSurface(uniforms.base.textureKey);
        bindUnit(gl, MASK_UNIT, maskTextures[0] ?? blank);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        for (const layer of uniforms.layers) {
            const mask = maskTextures[layer.maskUnit];

            if (!mask) continue;

            setLayerUniforms(layer, false);
            bindSurface(layer.textureKey);
            bindUnit(gl, MASK_UNIT, mask);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        pathLayer.draw(view, w, h);

        buildingsPass?.draw(view, w, h, scene.style);

        if (stampCount > 0 && atlasTex) {
            gl.useProgram(stampProg.program);
            gl.bindVertexArray(stampVao);
            gl.uniform1i(stampProg.uniform('uAtlas'), ATLAS_UNIT);
            gl.uniform3f(stampProg.uniform('uView'), view.x, view.y, view.zoom);
            gl.uniform2f(stampProg.uniform('uOut'), w, h);
            bindUnit(gl, ATLAS_UNIT, atlasTex);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, stampCount);
        }

        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function draw(view: TerrainView): void {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        render(canvas.width, canvas.height, view);
    }

    function readPixels(w: number, h: number): ImageData {
        if (!scene) throw new Error('terrain: readPixels before setScene');

        const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;

        if (w > max || h > max) throw new Error('terrain: bake size exceeds MAX_TEXTURE_SIZE');

        const tex = createTexture(gl);

        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

        const fbo = gl.createFramebuffer();

        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

        render(w, h, { x: 0, y: 0, zoom: w / scene.size.w });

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

    function dispose(): void {
        surfaceTextures.forEach((t) => gl.deleteTexture(t));
        surfaceTextures.clear();
        maskTextures.forEach((t) => gl.deleteTexture(t));
        maskTextures.length = 0;

        if (atlasTex) gl.deleteTexture(atlasTex);

        buildingsPass?.dispose();
        gl.deleteTexture(blank);
        gl.deleteBuffer(triBuf);
        gl.deleteBuffer(cornerBuf);
        gl.deleteBuffer(instBuf);
        gl.deleteVertexArray(triVao);
        gl.deleteVertexArray(stampVao);
        gl.deleteProgram(layerProg.program);
        gl.deleteProgram(stampProg.program);
        pathLayer.dispose();
    }

    return {
        setScene,
        uploadMasks,
        setStamps,
        draw,
        setBuildings: (instances, roofs) => buildingsPass?.set(instances, roofs),
        readPixels,
        dispose,
    };
}
