import { type Box, type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';

export function drawTitle(p: PaintCtx, name: string, subtitle: string, W: number): void {
    if (!name) return;

    const { c, st, S } = p;

    c.save();
    c.textAlign = 'center';
    c.font = 'italic 600 34px Georgia, serif';

    const tw = c.measureText(name).width;

    const x = W / 2;

    const y = 62;

    const bw = tw + 90;

    const bh = 62;

    const spaced = subtitle.toUpperCase().split('').join(' ');

    c.beginPath();
    c.roundRect(x - bw / 2, y - bh / 2 - 8, bw, bh, st === 'c' ? 10 : 4);

    if (st === 'c') {
        c.fillStyle = 'rgba(37,27,14,.78)';
        c.strokeStyle = '#d9bd78';
        c.lineWidth = 1.5;
    } else {
        c.fillStyle = '#f0e4c6';
        c.strokeStyle = S.ink;
        c.lineWidth = 2;
    }

    c.fill();
    c.stroke();
    c.fillStyle = st === 'c' ? '#f1e3bd' : S.ink;
    c.fillText(name, x, y + 6);
    c.font = '12px Georgia, serif';

    if (st === 'c') c.fillStyle = '#d9bd78';

    c.fillText(spaced, x, y + 22);
    c.restore();
}

export function drawCompass(p: PaintCtx, x: number, y: number): void {
    const { c, st, S } = p;

    const ink = st === 'c' ? '#2c2314' : S.ink;

    c.save();
    c.translate(x, y);
    c.fillStyle = st === 'c' ? 'rgba(241,227,189,.88)' : '#f0e4c6';
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 40, 0, TAU);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 34, 0, TAU);
    c.lineWidth = 0.8;
    c.stroke();

    for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate((i * Math.PI) / 2);
        c.beginPath();
        c.moveTo(0, -32);
        c.lineTo(5, -5);
        c.lineTo(0, 0);
        c.lineTo(-5, -5);
        c.closePath();
        c.fillStyle = i === 0 ? (st === 'c' ? '#a63a2d' : '#45301a') : ink;
        c.fill();
        c.restore();
    }

    for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate(Math.PI / 4 + (i * Math.PI) / 2);
        c.beginPath();
        c.moveTo(0, -22);
        c.lineTo(3, -4);
        c.lineTo(0, 0);
        c.lineTo(-3, -4);
        c.closePath();
        c.fillStyle = st === 'c' ? '#8a7a58' : '#8a7550';
        c.fill();
        c.restore();
    }

    c.fillStyle = ink;
    c.font = 'bold 13px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(p.labels?.north ?? 'N', 0, -42);
    c.restore();
}

export function compassCenter(h: number): [number, number] {
    return [84, h - 84];
}

/** Where the title can be, however long it is. */
export const titleBox = (w: number): Box => [0, 0, w, 100];

export function compassBox(h: number): Box {
    const [x, y] = compassCenter(h);

    return [0, y - 62, x + 84, y + 46];
}
