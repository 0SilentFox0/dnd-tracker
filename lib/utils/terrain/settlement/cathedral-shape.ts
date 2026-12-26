import type { RoofKind, SBuilding, SPart } from '@/types/maps/terrain';

/** The parts of a cathedral around its middle: one shape for the generated town and the hand-placed one */
export function cathedralShape(
    x: number,
    y: number,
    a: number,
    sc: number,
    rk: RoofKind
): Pick<SBuilding, 'parts' | 'post' | 'pre'> {
    const ca = Math.cos(a);

    const sa = Math.sin(a);

    const NL = 78 * sc;

    const NH = 26 * sc;

    const nave: SPart = {
        x: x - ca * 6 * sc,
        y: y - sa * 6 * sc,
        w: NL,
        h: NH,
        a,
        hip: false,
        rk,
    };

    const trans: SPart[] = [1, -1].map((sd) => {
        const px = x + ca * (NL * 0.08);

        const py = y + sa * (NL * 0.08);

        const aa = a + (sd * Math.PI) / 2;

        const wl = NH / 2 + NL * 0.2;

        return {
            x: px + (Math.cos(aa) * wl) / 2,
            y: py + (Math.sin(aa) * wl) / 2,
            w: wl,
            h: NH * 0.82,
            a: aa,
            cut: true,
            hip: false,
            rk,
        };
    });

    const tower: SPart = {
        x: x - ca * (NL / 2 + 6 * sc) + ca * (-6 * sc),
        y: y - sa * (NL / 2 + 6 * sc) + sa * (-6 * sc),
        w: 19 * sc,
        h: 19 * sc,
        a,
        hip: true,
        pyr: true,
        rk: 'lead',
        ht: 3,
    };

    const pre: NonNullable<SBuilding['pre']> = [];

    for (const sd of [1, -1]) {
        for (let k = -3; k <= 3; k++) {
            if (k === 0) continue;

            pre.push({
                t: 'butt',
                x: nave.x + ca * k * NL * 0.12 - sa * sd * (NH / 2 + 1.5),
                y: nave.y + sa * k * NL * 0.12 + ca * sd * (NH / 2 + 1.5),
                a,
                w: 3.4,
                h: 5,
            });
        }
    }

    return {
        parts: [nave, ...trans, tower],
        post: [
            {
                t: 'apse',
                x: x - ca * 6 * sc + (ca * NL) / 2,
                y: y - sa * 6 * sc + (sa * NL) / 2,
                a,
                r: NH / 2,
                rk,
            },
            {
                t: 'cone',
                x: tower.x + Math.cos(a + 2.4) * 10 * sc,
                y: tower.y + Math.sin(a + 2.4) * 10 * sc,
                r: 4.5 * sc,
                rk: 'slate',
            },
        ],
        pre,
    };
}
