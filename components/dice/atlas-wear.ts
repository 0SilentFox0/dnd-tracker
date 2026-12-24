import { type AtlasLayers, AUX_SCALE, CELL_PX } from './atlas-layers';
import type { Profile } from './atlas-profiles';

import { crackPath } from '@/lib/utils/dice-style';

interface Corner {
    x0: number;
    y0: number;
}

type Rand = () => number;

function paintShading(
    face: CanvasRenderingContext2D,
    { x0, y0 }: Corner,
    { sheen, edge }: Profile
) {
    if (sheen) {
        const diagonal = face.createLinearGradient(
            x0,
            y0,
            x0 + CELL_PX,
            y0 + CELL_PX
        );

        diagonal.addColorStop(0, `rgba(255,236,190,${sheen})`);
        diagonal.addColorStop(0.5, 'rgba(255,255,255,0)');
        diagonal.addColorStop(1, `rgba(0,0,0,${sheen})`);
        face.fillStyle = diagonal;
        face.fillRect(x0, y0, CELL_PX, CELL_PX);
    }

    if (edge) {
        const cx = x0 + CELL_PX / 2;

        const cy = y0 + CELL_PX / 2;

        const vignette = face.createRadialGradient(
            cx,
            cy,
            CELL_PX * 0.3,
            cx,
            cy,
            CELL_PX * 0.72
        );

        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, `rgba(0,0,0,${edge})`);
        face.fillStyle = vignette;
        face.fillRect(x0, y0, CELL_PX, CELL_PX);
    }
}

function paintSpecks(
    { face, glow }: AtlasLayers,
    { x0, y0 }: Corner,
    { speckles, stars = 0 }: Profile,
    rand: Rand
) {
    for (let i = 0; i < speckles; i++) {
        const dark = rand() < 0.6;

        face.fillStyle = dark ? 'rgba(0,0,0,0.3)' : 'rgba(255,240,210,0.16)';
        face.fillRect(
            x0 + rand() * CELL_PX,
            y0 + rand() * CELL_PX,
            1 + rand() * 2.5,
            1 + rand() * 2.5
        );
    }

    for (let i = 0; i < stars; i++) {
        const sx = x0 + rand() * CELL_PX;

        const sy = y0 + rand() * CELL_PX;

        const radius = 0.7 + rand() * rand() * 2.4;

        const alpha = 0.5 + rand() * 0.5;

        face.fillStyle = `rgba(235,240,255,${alpha})`;
        face.beginPath();
        face.arc(sx, sy, radius, 0, Math.PI * 2);
        face.fill();

        if (glow) {
            glow.fillStyle = `rgba(190,200,255,${alpha})`;
            glow.beginPath();
            glow.arc(
                sx * AUX_SCALE,
                sy * AUX_SCALE,
                radius * AUX_SCALE + 0.4,
                0,
                Math.PI * 2
            );
            glow.fill();
        }
    }
}

function paintCrack(
    { face, bump }: AtlasLayers,
    { x0, y0 }: Corner,
    rand: Rand
) {
    const path = crackPath(rand, CELL_PX, CELL_PX);

    face.strokeStyle = 'rgba(0,0,0,0.6)';
    face.lineWidth = 1.6;
    face.lineJoin = 'round';
    face.beginPath();
    path.forEach(([px, py], i) =>
        i ? face.lineTo(x0 + px, y0 + py) : face.moveTo(x0 + px, y0 + py)
    );
    face.stroke();

    if (bump) {
        const k = AUX_SCALE;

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

function paintScratches(
    { face, rough }: AtlasLayers,
    { x0, y0 }: Corner,
    { scratches }: Profile,
    rand: Rand
) {
    for (let i = 0; i < scratches; i++) {
        const sx = x0 + rand() * CELL_PX;

        const sy = y0 + rand() * CELL_PX;

        const angle = -0.6 + rand() * 0.4;

        const length = 14 + rand() * 40;

        const ex = sx + Math.cos(angle) * length;

        const ey = sy + Math.sin(angle) * length;

        face.strokeStyle =
            rand() < 0.5 ? 'rgba(255,245,220,0.22)' : 'rgba(0,0,0,0.25)';
        face.lineWidth = 0.8;
        face.beginPath();
        face.moveTo(sx, sy);
        face.lineTo(ex, ey);
        face.stroke();

        if (rough) {
            rough.strokeStyle = '#ffffff';
            rough.lineWidth = 0.8;
            rough.beginPath();
            rough.moveTo(sx * AUX_SCALE, sy * AUX_SCALE);
            rough.lineTo(ex * AUX_SCALE, ey * AUX_SCALE);
            rough.stroke();
        }
    }
}

/** Light, dust and damage of one face. All cells share one `rand`, so the order of the calls is the picture. */
export function paintCellWear(
    layers: AtlasLayers,
    corner: Corner,
    profile: Profile,
    rand: Rand
) {
    paintShading(layers.face, corner, profile);
    paintSpecks(layers, corner, profile, rand);

    if (rand() < profile.cracks) paintCrack(layers, corner, rand);

    paintScratches(layers, corner, profile, rand);
}
