import { atlasToneOf } from '@/lib/constants/terrain/world-channels';
import { createProgram, createTexture, type Program, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { layoutLabels } from '@/lib/utils/canvas/terrain/world/label-layout';
import { WORLD_VS } from '@/lib/utils/canvas/terrain/world/shaders';
import type { AtlasTone, TerrainLabel, TerrainScene, TerrainStyle } from '@/types/terrain';

export const LABEL_FONTS = {
    region: '700 {px}px "Cormorant SC"',
    area: '700 {px}px "Cormorant SC"',
    city: '700 {px}px "Cormorant SC"',
    sea: 'italic 500 {px}px "Alegreya"',
} as const;

type LabelFontKind = keyof typeof LABEL_FONTS;

interface LabelStyle {
    font: string;
    fill?: string;
    halo?: string;
    bold?: number;
}

const BRIGHT_HALO = 'rgba(250,240,214,0.85)';

// Inkarnate takes fill and halo from the map style palette; bright carries its own ink colours.
export const LABEL_STYLE: Record<AtlasTone, Record<LabelFontKind, LabelStyle>> = {
    inkarnate: {
        region: { font: LABEL_FONTS.region },
        area: { font: LABEL_FONTS.area },
        city: { font: LABEL_FONTS.city },
        sea: { font: LABEL_FONTS.sea },
    },
    bright: {
        region: { font: '700 {px}px "Cormorant SC"', fill: 'rgb(52,34,18)', halo: BRIGHT_HALO, bold: 0.045 },
        sea: { font: '700 {px}px "Cormorant SC"', fill: 'rgb(28,52,100)', halo: BRIGHT_HALO, bold: 0.045 },
        city: { font: 'italic 600 {px}px "Alegreya"', fill: 'rgb(176,28,22)', halo: BRIGHT_HALO, bold: 0.02 },
        area: { font: 'italic 600 {px}px "Alegreya"', fill: 'rgb(34,104,52)', halo: BRIGHT_HALO, bold: 0.02 },
    },
};

export const FONT_LOAD_TIMEOUT_MS = 3000;

const HALO_WIDTH = 0.18;

const REF_PX = 100;

const COLORS = {
    color: { fill: 'rgb(237,227,199)', halo: 'rgba(20,16,10,0.75)' },
    ink: { fill: 'rgb(34,27,19)', halo: 'rgba(236,226,200,0.8)' },
} as const;

export interface LabelTransform {
    scale: number;
    ox: number;
    oy: number;
    style: TerrainStyle;
    tone?: AtlasTone;
}

const fontOf = (kind: LabelFontKind, px: number, tone: AtlasTone = 'inkarnate'): string =>
    LABEL_STYLE[tone][kind].font.replace('{px}', String(px));

export function drawLabels(c: CanvasRenderingContext2D, labels: readonly TerrainLabel[], t: LabelTransform): void {
    const tone = t.tone ?? 'inkarnate';

    const base = COLORS[t.style];

    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';

    const placements = layoutLabels(labels, (label) => {
        c.font = fontOf(label.kind ?? 'region', REF_PX, tone);

        return Array.from(label.text).map((g) => (c.measureText(g).width * label.size) / REF_PX);
    });

    labels.forEach((label, i) => {
        const { dx, dy, k } = placements[i];

        const px = label.size * k * t.scale;

        if (px < 1) return;

        const kind = label.kind ?? 'region';

        c.save();
        c.translate((label.x + dx - t.ox) * t.scale, (label.y + dy - t.oy) * t.scale);

        if (label.r) c.rotate(label.r);

        c.font = fontOf(kind, px, tone);

        const glyphs = Array.from(label.text);

        const gap = (label.spacing ?? 0) * px;

        const widths = glyphs.map((g) => c.measureText(g).width);

        let x = -(widths.reduce((a, b) => a + b, 0) + gap * (glyphs.length - 1)) / 2;

        const xs = widths.map((w) => {
            const at = x;

            x += w + gap;

            return at;
        });

        const look = LABEL_STYLE[tone][kind];

        c.lineWidth = HALO_WIDTH * px;
        c.strokeStyle = look.halo ?? base.halo;
        glyphs.forEach((g, j) => c.strokeText(g, xs[j], 0));
        c.fillStyle = look.fill ?? base.fill;
        glyphs.forEach((g, j) => c.fillText(g, xs[j], 0));

        if (look.bold) {
            c.lineWidth = look.bold * px;
            c.strokeStyle = look.fill ?? base.fill;
            glyphs.forEach((g, j) => c.strokeText(g, xs[j], 0));
        }

        c.restore();
    });
}

let fontsLoad: Promise<void> | null = null;

let fontsDone = false;

/** Resolves once the label faces are usable; never rejects, a timeout just logs and lets the fallback face draw. */
export function loadLabelFonts(): Promise<void> {
    fontsLoad ??= requestFonts().then(() => {
        fontsDone = true;
    });

    return fontsLoad;
}

export const resetLabelFontsForTest = (): void => {
    fontsLoad = null;
    fontsDone = false;
};

async function requestFonts(): Promise<void> {
    if (typeof document === 'undefined' || !document.fonts) return;

    const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), FONT_LOAD_TIMEOUT_MS));

    const loads = Promise.all([
        document.fonts.load(fontOf('region', 32), 'Aa'),
        document.fonts.load(fontOf('sea', 32), 'Aa'),
    ]).then(() => 'ok' as const);

    try {
        if ((await Promise.race([loads, timeout])) === 'timeout') console.error('[terrain] label fonts timed out');
    } catch (error) {
        console.error('[terrain] label fonts failed to load', error);
    }
}

const LABEL_FS = `#version 300 es
precision mediump float;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uOut;
void main(){o=texture(uTex,vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uOut);}`;

export interface LabelLayer {
    draw(a: { w: number; h: number; view: { x: number; y: number; zoom: number }; scene: TerrainScene }): void;
    dispose(): void;
}

/** Labels are rasterised with the 2D canvas and composited over the frame; redrawn only when labels or view change. */
export function createLabelLayer(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): LabelLayer {
    let prog: Program | null = null;

    let tex: WebGLTexture | null = null;

    let canvas: HTMLCanvasElement | null = null;

    let key = '';

    let seen: readonly TerrainLabel[] | null = null;

    function draw(a: { w: number; h: number; view: { x: number; y: number; zoom: number }; scene: TerrainScene }): void {
        const { labels } = a.scene;

        if (labels.length === 0) return;

        if (!fontsDone) void loadLabelFonts().then(() => (key = ''));

        prog ??= createProgram(gl, WORLD_VS, LABEL_FS);
        canvas ??= document.createElement('canvas');
        tex ??= createTexture(gl);

        const tone = atlasToneOf(a.scene);

        const next = `${a.w}|${a.h}|${a.view.x}|${a.view.y}|${a.view.zoom}|${a.scene.style}|${tone}|${fontsDone}`;

        if (next !== key || seen !== labels) {
            canvas.width = a.w;
            canvas.height = a.h;

            const c = canvas.getContext('2d');

            if (!c) return;

            drawLabels(c, labels, { scale: a.view.zoom, ox: a.view.x, oy: a.view.y, style: a.scene.style, tone });
            uploadImage(gl, tex, canvas, { premultiply: true });
            key = next;
            seen = labels;
        }

        gl.viewport(0, 0, a.w, a.h);
        gl.useProgram(prog.program);
        gl.bindVertexArray(triVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(prog.uniform('uTex'), 0);
        gl.uniform2f(prog.uniform('uOut'), a.w, a.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
    }

    function dispose(): void {
        if (prog) gl.deleteProgram(prog.program);

        if (tex) gl.deleteTexture(tex);

        prog = null;
        tex = null;
        canvas = null;
    }

    return { draw, dispose };
}
