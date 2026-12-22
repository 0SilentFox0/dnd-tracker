import { atlasToneOf, BAKE_TIME, stampLookOf, WORLD_REF_EDGE, WORLD_TEXTURES, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import {
    bindUnit,
    createProgram,
    createTexture,
    getGl2,
    type Program,
    uploadImage,
} from '@/lib/utils/canvas/terrain/gl';
import { uploadMaskTextures } from '@/lib/utils/canvas/terrain/mask-upload';
import {
    createPathLayer,
    PATH_FS,
    PATH_VS,
} from '@/lib/utils/canvas/terrain/path-strokes';
import type { TerrainRenderer, TerrainView } from '@/lib/utils/canvas/terrain/renderer-types';
import { createLocationSync } from '@/lib/utils/canvas/terrain/settlement/location-sync';
import { FULLSCREEN_VS, LAYER_FS } from '@/lib/utils/canvas/terrain/shaders';
import {
    type AutoStampEntry,
    buildStampBatch,
} from '@/lib/utils/canvas/terrain/stamp-batch';
import { drawStampPass } from '@/lib/utils/canvas/terrain/stamp-draw';
import { createStampProgram, type StampProgram } from '@/lib/utils/canvas/terrain/stamp-program';
import {
    buildLayerUniforms,
    type LayerUniform,
    type LayerUniforms,
} from '@/lib/utils/canvas/terrain/uniforms';
import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/auto-entries';
import { createWorldPass, type WorldPass } from '@/lib/utils/canvas/terrain/world/pass';
import { createRiverLayer, type RiverLayer } from '@/lib/utils/canvas/terrain/world/river-layer';
import { createRoadLayer, type RoadLayer } from '@/lib/utils/canvas/terrain/world/roads';
import { scatterKeyOf } from '@/lib/utils/canvas/terrain/world/scatter-key';
import { makeWorldSprites } from '@/lib/utils/canvas/terrain/world/sprites';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { AutoStamp } from '@/lib/utils/terrain/world/auto-stamp-types';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/auto-stamps';
import { createBiomeSampler } from '@/lib/utils/terrain/world/stamp-grade';
import { runTerrainJob } from '@/lib/workers/terrain-client';
import type { AtlasTone, TerrainScene, TerrainStamp } from '@/types/terrain';

export type { TerrainRenderer, TerrainView };

const LIFT_UNIT = 5;

const MASK_UNIT = 0;

const TEX_UNIT = 1;

const ATLAS_UNIT = 2;

export function createTerrainRenderer(canvas: HTMLCanvasElement): TerrainRenderer | null {
    const ctx0 = getGl2(canvas);

    if (!ctx0) return null;

    const gl: WebGL2RenderingContext = ctx0;

    let tone: AtlasTone = 'inkarnate';

    let layerProg: Program;

    let stampProgram: StampProgram;

    let pathProg: Program;

    try {
        layerProg = createProgram(gl, FULLSCREEN_VS, LAYER_FS);
        stampProgram = createStampProgram(gl);
        pathProg = createProgram(gl, PATH_VS, PATH_FS);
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

    const pathLayer = createPathLayer(gl, pathProg);

    let scene: TerrainScene | null = null;

    let worldPass: WorldPass | null = null;

    const locationSync = createLocationSync(gl, triVao);

    let roadLayer: RoadLayer | null = null;

    let riverLayer: RiverLayer | null = null;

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

    let stampData: Float32Array<ArrayBufferLike> = new Float32Array(0);

    let stampCount = 0;

    let sprites = new Map<string, TexImageSource>();

    let spritesKey = '';

    let lastMasks: MaskSet | null = null;

    let masksChanged = false;

    let scatterKey = '';

    let stampsDirty = false;

    let lastStamps: TerrainStamp[] = [];

    let lastImages = new Map<string, TexImageSource>();

    let lastAuto: AutoStampEntry[] = [];

    let groundSample: ReturnType<typeof createBiomeSampler> | null = null;

    const groundTint = (x: number, y: number): [number, number, number] | undefined => {
        if (!scene || !lastMasks) return undefined;

        groundSample ??= createBiomeSampler(lastMasks);

        return [...groundSample((x / scene.size.w) * lastMasks.w, (y / scene.size.h) * lastMasks.h).tint] as [number, number, number];
    };

    const groundSnow = (x: number, y: number): number => {
        if (!scene || !lastMasks) return 0;

        groundSample ??= createBiomeSampler(lastMasks);

        return groundSample((x / scene.size.w) * lastMasks.w, (y / scene.size.h) * lastMasks.h).weights.snow;
    };

    const groundDesert = (x: number, y: number): number => {
        if (!scene || !lastMasks) return 0;

        groundSample ??= createBiomeSampler(lastMasks);

        const r = scene.size.w * 0.03;

        let best = 0;

        for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
            const w = groundSample(((x + dx) / scene.size.w) * lastMasks.w, ((y + dy) / scene.size.h) * lastMasks.h).weights.desert;

            if (w > best) best = w;
        }

        return best;
    };

    function setScene(next: TerrainScene, textures: Map<string, TexImageSource>): void {
        scene = next;

        const nextTone = atlasToneOf(next);

        if (nextTone !== tone) {
            tone = nextTone;
            stampProgram.setTone(tone);
        }

        if (next.mode === 'location') {
            locationSync.setScene(next, textures);

            return;
        }

        const unit = (Math.max(next.size.w, next.size.h) / WORLD_REF_EDGE) / worldScaleOf(next);

        const seaRivers = next.mode === 'world' && next.style === 'color' && stampLookOf(next) === 'painted';

        pathLayer.set(next.paths, next.style, { world: next.mode === 'world', unit, rivers: !seaRivers });

        if (next.mode === 'world') {
            riverLayer ??= createRiverLayer(gl);
            riverLayer?.setTone(tone);
            riverLayer?.set(seaRivers ? next.paths : [], unit);
            roadLayer ??= createRoadLayer(gl);
            roadLayer?.set(next.style === 'ink' ? [] : next.paths, unit);
            uniforms = null;
            worldPass ??= createWorldPass(gl, triVao);

            if (!worldPass) throw new Error('terrain: world pass unavailable');

            worldPass.setTone(tone);
            worldPass.setTextures(textures);

            const scatter = scatterKeyOf(next);

            if (scatter !== scatterKey) {
                scatterKey = scatter;
                lastAuto = [];
                masksChanged = true;
                scatterToken++;
                worldPass.markMasksDirty();
            }

            const key = `${next.style}:${next.seed}`;

            if (key !== spritesKey) {
                spritesKey = key;
                sprites = makeWorldSprites(next.style, next.seed);
            }

            return;
        }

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

    function uploadMasks(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void {
        if (scene?.mode === 'location') return locationSync.uploadMasks(set);

        const resized = set.w !== maskSize.w || set.h !== maskSize.h;

        worldPass?.markMasksDirty(resized ? null : dirty);
        lastMasks = set;
        masksChanged = true;
        maskSize = uploadMaskTextures(gl, maskTextures, maskSize, set, dirty, only);
    }

    function setStamps(
        stamps: TerrainStamp[],
        images: Map<string, TexImageSource>,
        auto: AutoStampEntry[] = lastAuto,
    ): void {
        if (!scene) return;

        lastStamps = stamps;
        lastImages = images;
        lastAuto = auto;
        stampsDirty = true;
    }

    // Built lazily so a load's setStamps and the settle that follows it cost one atlas.
    function flushStamps(): void {
        if (!stampsDirty || !scene) return;

        stampsDirty = false;

        const world = scene.mode === 'world';

        const auto = lastAuto;

        const stamps = lastStamps;

        const images = lastImages;

        const batch = buildStampBatch(scene, stamps, world ? new Map([...images, ...sprites]) : images, world ? auto : [], world ? groundTint : undefined, world ? groundSnow : undefined, world ? groundDesert : undefined);

        stampData = batch.data;
        stampCount = batch.count;

        if (!atlasTex) {
            atlasTex = createTexture(gl, { mipmap: true });
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
        }

        if (stampCount > 0) uploadImage(gl, atlasTex, batch.atlas, { premultiply: true, mipmap: true });

        stampProgram.upload(stampData);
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

    function render(w: number, h: number, view: TerrainView, time: number, anim: boolean, bake = false): void {
        if (scene?.mode === 'location') return void (bake ? locationSync.bake(w, h, time) : locationSync.draw(w, h, view, time));

        flushStamps();

        const world = scene?.mode === 'world' ? worldPass : null;

        if (!scene || (!uniforms && !world)) return;

        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        if (world) {
            world.drawBase({ w, h, view, scene, maskTex: maskTextures, maskSize, time, anim });
        } else if (uniforms) {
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
        }

        const bindLift = world ? (prog: Program) => world.bindLift(prog, LIFT_UNIT) : undefined;

        if (world) riverLayer?.draw({ view, w, h, sea: world.texture(WORLD_TEXTURES.sea), fields: world.fields(), scene: scene.size, seed: scene.seed % 97, time, anim, bindLift });

        pathLayer.draw(view, w, h);

        if (world) roadLayer?.draw({ view, w, h, texture: world.texture(WORLD_TEXTURES.road), seed: scene.seed % 97, bindLift });

        if (stampCount > 0 && atlasTex) {
            gl.bindVertexArray(stampProgram.vao);
            bindUnit(gl, ATLAS_UNIT, atlasTex);
            drawStampPass(gl, stampProgram.prog(), { scene, view, w, h, count: stampCount, bindLift });
        }

        world?.drawFx({ w, h, view, scene, maskTex: maskTextures, maskSize, time, anim });

        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function draw(view: TerrainView, time: number = BAKE_TIME): void {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        render(canvas.width, canvas.height, view, time, true);
    }

    let scatterToken = 0;

    function settle(): void {
        if (scene?.mode === 'location') return locationSync.settle();

        if (!scene || scene.mode !== 'world' || !lastMasks || !masksChanged) return;

        masksChanged = false;
        scatterToken++;
        groundSample = null;
        worldPass?.settleRelief();
        performance.clearMarks('terrain:scatter-start');
        performance.clearMeasures('terrain:scatter');
        performance.mark('terrain:scatter-start');

        const auto = scatterAutoStamps(lastMasks, scene.size, scene.seed, scene.style, worldScaleOf(scene), stampLookOf(scene), atlasToneOf(scene));

        performance.measure('terrain:scatter', 'terrain:scatter-start');
        setStamps(lastStamps, lastImages, autoStampEntries(auto, scene.size, scene.style, worldScaleOf(scene), atlasToneOf(scene)));
    }

    /** Like `settle` but the auto-stamp scatter runs in a worker; `onReady` fires when the new stamps are queued for the next draw. */
    function settleAsync(onReady: () => void): Promise<void> {
        if (scene?.mode !== 'world' || !lastMasks || !masksChanged) {
            settle();
            onReady();

            return Promise.resolve();
        }

        const current = scene;

        const token = ++scatterToken;

        const job = runTerrainJob({
            kind: 'scatter',
            masks: lastMasks,
            size: current.size,
            seed: current.seed,
            style: current.style,
            worldScale: worldScaleOf(current),
            look: stampLookOf(current),
            tone: atlasToneOf(current),
        });

        if (!job) {
            settle();
            onReady();

            return Promise.resolve();
        }

        masksChanged = false;
        groundSample = null;
        worldPass?.settleRelief();
        onReady();

        return job.then(
            (auto) => {
                if (token !== scatterToken) return;

                setStamps(lastStamps, lastImages, autoStampEntries(auto as AutoStamp[], current.size, current.style, worldScaleOf(current), atlasToneOf(current)));
                onReady();
            },
            () => {
                if (token !== scatterToken) return;

                masksChanged = true;
                settle();
                onReady();
            },
        );
    }

    function readPixels(w: number, h: number, opts: { anim?: boolean; time?: number } = {}): ImageData {
        if (!scene) throw new Error('terrain: readPixels before setScene');

        const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;

        if (w > max || h > max) throw new Error('terrain: bake size exceeds MAX_TEXTURE_SIZE');

        const tex = createTexture(gl);

        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

        const fbo = gl.createFramebuffer();

        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

        render(w, h, { x: 0, y: 0, zoom: w / scene.size.w }, opts.time ?? BAKE_TIME, opts.anim ?? false, true);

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

        worldPass?.dispose();
        locationSync.dispose();
        gl.deleteTexture(blank);
        gl.deleteBuffer(triBuf);
        gl.deleteVertexArray(triVao);
        gl.deleteProgram(layerProg.program);
        stampProgram.dispose();
        pathLayer.dispose();
        roadLayer?.dispose();
        riverLayer?.dispose();
    }

    return {
        setScene,
        setSettlementLabels: locationSync.setLabels,
        uploadMasks,
        hasMasks: (set) => (scene?.mode === 'location' ? locationSync.hasMasks(set) : lastMasks === set && maskTextures.length > 0),
        setStamps,
        draw,
        settle,
        settleAsync,
        get animated() {
            return scene?.mode === 'world' || locationSync.animated;
        },
        readPixels,
        settlementTopAlpha: () => locationSync.topAlpha(),
        groundPoint: (p) => worldPass?.groundAt(p) ?? p,
        dispose,
    };
}
