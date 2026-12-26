type Mat = number[];

const SEPIA = 0.6;

const SATURATE = 1.4;

const HUE_DEG = -8;

function sepia(a: number): Mat {
    const k = 1 - a;

    return [
        0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k,
        0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k,
        0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k,
    ];
}

function saturate(s: number): Mat {
    return [
        0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
    ];
}

function hueRotate(deg: number): Mat {
    const r = (deg * Math.PI) / 180;

    const c = Math.cos(r);

    const s = Math.sin(r);

    return [
        0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
    ];
}

function mul(a: Mat, b: Mat): Mat {
    const out: Mat = [];

    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            out.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]);
        }
    }

    return out;
}

// Safari has no ctx.filter, so the CSS filter chain is applied as one matrix (sepia first, as CSS does).
export function desertTintMatrix(): number[] {
    return mul(hueRotate(HUE_DEG), mul(saturate(SATURATE), sepia(SEPIA)));
}

export function applyDesertTint(data: Uint8ClampedArray): void {
    const m = desertTintMatrix();

    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];

        const g = data[i + 1];

        const b = data[i + 2];

        data[i] = m[0] * r + m[1] * g + m[2] * b;
        data[i + 1] = m[3] * r + m[4] * g + m[5] * b;
        data[i + 2] = m[6] * r + m[7] * g + m[8] * b;
    }
}
