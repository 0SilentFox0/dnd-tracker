export function pickActiveSection(
    tops: { id: string; top: number }[],
    line: number
): string | null {
    if (!tops.length) return null;

    let active = tops[0].id;

    for (const t of tops) if (t.top <= line) active = t.id;

    return active;
}
