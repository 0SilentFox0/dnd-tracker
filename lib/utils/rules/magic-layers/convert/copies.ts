/** Fills the places of every level with known spells in turn; keys are `<level>:<spellId>` */
export function autoCopies(
    places: Record<string, number>,
    known: readonly { id: string; level: number }[],
    raise: boolean
): Record<string, number> {
    const out: Record<string, number> = {};

    for (const [at, count] of Object.entries(places)) {
        const level = Number(at);

        let from = level;

        const atLevel = () => known.filter((s) => s.level === from);

        while (raise && from > 1 && atLevel().length === 0) from -= 1;

        const spells = atLevel();

        if (spells.length === 0) continue;

        for (let i = 0; i < count; i++) {
            const key = `${level}:${spells[i % spells.length].id}`;

            out[key] = (out[key] ?? 0) + 1;
        }
    }

    return out;
}
