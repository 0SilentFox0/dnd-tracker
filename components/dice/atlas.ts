import { contrastTextColor } from '@/lib/theme/contrast-text-color';
import {
    crackPath,
    faceColor,
    glowIntensity,
    hashString,
    heightFieldCached,
    materialParams,
    mulberry32,
    needsOutline,
    paintSurface,
    styleKey,
    type SurfaceKind,
} from '@/lib/utils/dice-style';
import type { DieSides } from '@/types/battle-actions';
import type { DiceMaterial, DiceStyle } from '@/types/dice-style';

export const CELL_PX = 256;

export const AUX_PX = 128;

const FONT_PX: Record<DieSides, number> = {
    4: 76,
    6: 124,
    8: 84,
    10: 88,
    12: 112,
    20: 88,
};

interface Profile {
    frequency: number;
    octaves: number;
    contrast: number;
    albedoAlpha: number;
    speckles: number;
    cracks: number;
    scratches: number;
    edge: number;
    sheen: number;
    stars?: number;
    surface?: SurfaceKind;
}

const PROFILES: Partial<Record<DiceMaterial, Profile>> = {
    stone: {
        frequency: 16,
        octaves: 5,
        contrast: 1.6,
        albedoAlpha: 0.9,
        speckles: 480,
        cracks: 0.7,
        scratches: 0,
        edge: 0.4,
        sheen: 0,
    },
    metal: {
        frequency: 28,
        octaves: 4,
        contrast: 0.8,
        albedoAlpha: 0.3,
        speckles: 0,
        cracks: 0,
        scratches: 16,
        edge: 0.18,
        sheen: 0.3,
    },
    glass: {
        frequency: 10,
        octaves: 3,
        contrast: 0.35,
        albedoAlpha: 0.12,
        speckles: 0,
        cracks: 0,
        scratches: 0,
        edge: 0,
        sheen: 0.14,
    },
    wood: {
        frequency: 0,
        octaves: 0,
        contrast: 0,
        albedoAlpha: 0,
        speckles: 0,
        cracks: 0,
        scratches: 0,
        edge: 0.22,
        sheen: 0,
        surface: 'wood',
    },
    marble: {
        frequency: 0,
        octaves: 0,
        contrast: 0,
        albedoAlpha: 0,
        speckles: 0,
        cracks: 0,
        scratches: 0,
        edge: 0.16,
        sheen: 0.1,
        surface: 'marble',
    },
    nebula: {
        frequency: 0,
        octaves: 0,
        contrast: 0,
        albedoAlpha: 0,
        speckles: 0,
        cracks: 0,
        scratches: 0,
        edge: 0.34,
        sheen: 0,
        stars: 46,
        surface: 'nebula',
    },
};

export interface AtlasCanvases {
    albedo: HTMLCanvasElement;
    bump: HTMLCanvasElement | null;
    rough: HTMLCanvasElement | null;
    emissive: HTMLCanvasElement | null;
}

export function createAtlasCanvases(style: DiceStyle): AtlasCanvases {
    const make = () => document.createElement('canvas');

    return {
        albedo: make(),
        bump: style.material === 'plastic' ? null : make(),
        rough: materialParams(style.material).roughnessMap ? make() : null,
        emissive:
            style.material !== 'plastic' && glowIntensity(style) > 0
                ? make()
                : null,
    };
}

export function atlasGrid(faceCount: number) {
    const cols = Math.ceil(Math.sqrt(faceCount));

    return { cols, rows: Math.ceil(faceCount / cols) };
}

export const faceLabel = (v: number, tens: boolean, units = false) =>
    tens ? (v === 10 ? '00' : `${v}0`) : units && v === 10 ? '0' : String(v);

export const atlasKey = (
    sides: DieSides,
    tens: boolean,
    units: boolean,
    style: DiceStyle
) => `${sides}${tens ? 't' : ''}${units ? 'u' : ''}|${styleKey(style)}`;

function shade(hex: string, amount: number): string {
    const value = /^#[\da-f]{6}$/i.test(hex) ? hex : '#888888';

    const target = amount < 0 ? 0 : 255;

    const t = Math.abs(amount);

    const channel = (i: number) =>
        Math.round(
            parseInt(value.slice(1 + i * 2, 3 + i * 2), 16) * (1 - t) +
                target * t
        );

    return `rgb(${channel(0)},${channel(1)},${channel(2)})`;
}

function context(canvas: HTMLCanvasElement, width: number, height: number) {
    canvas.width = width;
    canvas.height = height;

    const g = canvas.getContext('2d');

    if (!g) throw new Error('2d context unavailable');

    return g;
}

export function drawAtlas(
    canvases: AtlasCanvases,
    opts: {
        sides: DieSides;
        tens: boolean;
        units: boolean;
        style: DiceStyle;
        image: HTMLImageElement | null;
        cellPx?: number;
    }
) {
    const { sides, tens, units, style, image, cellPx = CELL_PX } = opts;

    const S = cellPx / CELL_PX;

    const { cols, rows } = atlasGrid(sides);

    const width = cols * CELL_PX;

    const height = rows * CELL_PX;

    const auxW = cols * AUX_PX;

    const auxH = rows * AUX_PX;

    const dev = (n: number) => Math.round(n * S);

    const k = AUX_PX / CELL_PX;

    const scaled = (canvas: HTMLCanvasElement, w: number, h: number) => {
        const c = context(canvas, dev(w), dev(h));

        c.scale(S, S);

        return c;
    };

    const g = scaled(canvases.albedo, width, height);

    const bump = canvases.bump && scaled(canvases.bump, auxW, auxH);

    const rough = canvases.rough && scaled(canvases.rough, auxW, auxH);

    const glow = canvases.emissive && scaled(canvases.emissive, auxW, auxH);

    const profile = PROFILES[style.material];

    const engraved = style.material !== 'plastic';

    const rand = mulberry32(hashString(`${sides}|${style.material}`));

    const size = tens ? FONT_PX[sides] * 0.74 : FONT_PX[sides];

    const outline = needsOutline(style, sides);

    const font = `${engraved ? '700' : '800'} ${size}px ${
        engraved ? 'Georgia, "Times New Roman", serif' : 'system-ui, sans-serif'
    }`;

    g.fillStyle = faceColor(style, sides);
    g.fillRect(0, 0, width, height);

    if (bump) {
        bump.fillStyle = '#808080';
        bump.fillRect(0, 0, auxW, auxH);
    }

    if (profile && bump) {
        const heightSeed = hashString(`${sides}|${style.material}|h`);

        const surface = profile.surface
            ? paintSurface(
                  profile.surface,
                  dev(auxW),
                  dev(auxH),
                  heightSeed,
                  faceColor(style, sides)
              )
            : null;

        const pixels =
            surface?.height ??
            heightFieldCached(dev(auxW), dev(auxH), {
                seed: heightSeed,
                frequency: profile.frequency,
                octaves: profile.octaves,
                contrast: profile.contrast,
            });

        if (surface) {
            const tint = bump.createImageData(dev(auxW), dev(auxH));

            tint.data.set(surface.rgba);
            bump.putImageData(tint, 0, 0);
            g.imageSmoothingEnabled = true;
            g.drawImage(canvases.bump as HTMLCanvasElement, 0, 0, width, height);
        }

        const data = bump.createImageData(dev(auxW), dev(auxH));

        for (let i = 0; i < pixels.length; i++) {
            data.data[i * 4] = pixels[i];
            data.data[i * 4 + 1] = pixels[i];
            data.data[i * 4 + 2] = pixels[i];
            data.data[i * 4 + 3] = 255;
        }

        bump.putImageData(data, 0, 0);

        if (profile.albedoAlpha) {
            g.save();
            g.globalCompositeOperation = 'overlay';
            g.globalAlpha = profile.albedoAlpha;
            g.imageSmoothingEnabled = true;
            g.drawImage(canvases.bump as HTMLCanvasElement, 0, 0, width, height);
            g.restore();
        }

        if (rough) {
            rough.fillStyle = '#a0a0a0';
            rough.fillRect(0, 0, auxW, auxH);
            rough.save();
            rough.globalCompositeOperation = 'overlay';
            rough.globalAlpha = 0.9;
            rough.drawImage(canvases.bump as HTMLCanvasElement, 0, 0, auxW, auxH);
            rough.restore();
        }
    }

    if (glow) {
        glow.fillStyle = '#000000';
        glow.fillRect(0, 0, auxW, auxH);
    }

    const inkGradient = (cy: number) => {
        const gradient = g.createLinearGradient(0, cy - size / 2, 0, cy + size / 2);

        gradient.addColorStop(0, shade(style.ink, 0.28));
        gradient.addColorStop(0.55, style.ink);
        gradient.addColorStop(1, shade(style.ink, -0.32));

        return gradient;
    };

    const strokeColor =
        contrastTextColor(style.ink) === '#ffffff' ? '#000000' : '#ffffff';

    for (let v = 1; v <= sides; v++) {
        const x0 = ((v - 1) % cols) * CELL_PX;

        const y0 = Math.floor((v - 1) / cols) * CELL_PX;

        const cx = x0 + CELL_PX / 2;

        const cy = y0 + CELL_PX / 2;

        if (profile) {
            if (profile.sheen) {
                const diagonal = g.createLinearGradient(
                    x0,
                    y0,
                    x0 + CELL_PX,
                    y0 + CELL_PX
                );

                diagonal.addColorStop(0, `rgba(255,236,190,${profile.sheen})`);
                diagonal.addColorStop(0.5, 'rgba(255,255,255,0)');
                diagonal.addColorStop(1, `rgba(0,0,0,${profile.sheen})`);
                g.fillStyle = diagonal;
                g.fillRect(x0, y0, CELL_PX, CELL_PX);
            }

            if (profile.edge) {
                const vignette = g.createRadialGradient(
                    cx,
                    cy,
                    CELL_PX * 0.3,
                    cx,
                    cy,
                    CELL_PX * 0.72
                );

                vignette.addColorStop(0, 'rgba(0,0,0,0)');
                vignette.addColorStop(1, `rgba(0,0,0,${profile.edge})`);
                g.fillStyle = vignette;
                g.fillRect(x0, y0, CELL_PX, CELL_PX);
            }

            for (let i = 0; i < profile.speckles; i++) {
                const dark = rand() < 0.6;

                g.fillStyle = dark ? 'rgba(0,0,0,0.3)' : 'rgba(255,240,210,0.16)';
                g.fillRect(
                    x0 + rand() * CELL_PX,
                    y0 + rand() * CELL_PX,
                    1 + rand() * 2.5,
                    1 + rand() * 2.5
                );
            }

            for (let i = 0; i < (profile.stars ?? 0); i++) {
                const sx = x0 + rand() * CELL_PX;

                const sy = y0 + rand() * CELL_PX;

                const radius = 0.7 + rand() * rand() * 2.4;

                const alpha = 0.5 + rand() * 0.5;

                g.fillStyle = `rgba(235,240,255,${alpha})`;
                g.beginPath();
                g.arc(sx, sy, radius, 0, Math.PI * 2);
                g.fill();

                if (glow) {
                    glow.fillStyle = `rgba(190,200,255,${alpha})`;
                    glow.beginPath();
                    glow.arc(sx * k, sy * k, radius * k + 0.4, 0, Math.PI * 2);
                    glow.fill();
                }
            }

            if (rand() < profile.cracks) {
                const path = crackPath(rand, CELL_PX, CELL_PX);

                g.strokeStyle = 'rgba(0,0,0,0.6)';
                g.lineWidth = 1.6;
                g.lineJoin = 'round';
                g.beginPath();
                path.forEach(([px, py], i) =>
                    i ? g.lineTo(x0 + px, y0 + py) : g.moveTo(x0 + px, y0 + py)
                );
                g.stroke();

                if (bump) {
                    bump.strokeStyle = '#000000';
                    bump.lineWidth = 1.6;
                    bump.beginPath();
                    path.forEach(([px, py], i) =>
                        i
                            ? bump.lineTo(x0 * k + px * k, y0 * k + py * k)
                            : bump.moveTo(x0 * k + px * k, y0 * k + py * k)
                    );
                    bump.stroke();
                }
            }

            for (let i = 0; i < profile.scratches; i++) {
                const sx = x0 + rand() * CELL_PX;

                const sy = y0 + rand() * CELL_PX;

                const angle = -0.6 + rand() * 0.4;

                const length = 14 + rand() * 40;

                const ex = sx + Math.cos(angle) * length;

                const ey = sy + Math.sin(angle) * length;

                g.strokeStyle =
                    rand() < 0.5
                        ? 'rgba(255,245,220,0.22)'
                        : 'rgba(0,0,0,0.25)';
                g.lineWidth = 0.8;
                g.beginPath();
                g.moveTo(sx, sy);
                g.lineTo(ex, ey);
                g.stroke();

                if (rough) {
                    rough.strokeStyle = '#ffffff';
                    rough.lineWidth = 0.8;
                    rough.beginPath();
                    rough.moveTo(sx * k, sy * k);
                    rough.lineTo(ex * k, ey * k);
                    rough.stroke();
                }
            }
        }

        if (image) {
            g.globalAlpha = style.imageOpacity;
            g.drawImage(image, x0, y0, CELL_PX, CELL_PX);
            g.globalAlpha = 1;
        }

        const label = faceLabel(v, tens, units);

        g.font = font;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';

        if (outline) {
            g.strokeStyle = strokeColor;
            g.lineWidth = size * 0.08;
            g.strokeText(label, cx, cy);
        }

        if (engraved) {
            g.fillStyle = 'rgba(255,240,210,0.22)';
            g.fillText(label, cx + 1.8, cy + 2.2);
            g.fillStyle = 'rgba(0,0,0,0.7)';
            g.fillText(label, cx - 1.6, cy - 2);
            g.fillStyle = inkGradient(cy);
        } else {
            g.fillStyle = style.ink;
        }

        g.fillText(label, cx, cy);

        if (v === 6 || v === 9) {
            g.fillRect(cx - size * 0.28, cy + size * 0.46, size * 0.56, 6);
        }

        const auxLabel = (
            target: CanvasRenderingContext2D,
            fill: string,
            blur: number
        ) => {
            target.font = font.replace(`${size}px`, `${size * k}px`);
            target.textAlign = 'center';
            target.textBaseline = 'middle';
            target.fillStyle = fill;
            target.shadowColor = fill;
            target.shadowBlur = blur;
            target.fillText(label, cx * k, cy * k);

            if (v === 6 || v === 9)
                target.fillRect(
                    (cx - size * 0.28) * k,
                    (cy + size * 0.46) * k,
                    size * 0.56 * k,
                    3
                );

            target.shadowBlur = 0;
        };

        if (bump && engraved) auxLabel(bump, '#000000', 3);

        if (glow) auxLabel(glow, style.ink, 6);
    }
}
