/** `base`, or `base_2`, `base_3`, …: the first that is free, within the length of a scale id */
export function freeScaleId(base: string, taken: ReadonlySet<string>): string {
    let id = base;

    for (let n = 2; taken.has(id); n++) id = `${base.slice(0, 21)}_${n}`;

    return id;
}
