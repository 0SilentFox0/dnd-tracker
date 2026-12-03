export const intOr = (v: string, fallback: number) => {
    const n = parseInt(v, 10);

    return Number.isNaN(n) ? fallback : n;
};
