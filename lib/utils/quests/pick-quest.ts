export function pickQuest<T extends { id: string; tracked: boolean }>(
    filtered: T[],
    selected: string | null
): T | undefined {
    return (
        filtered.find((q) => q.id === selected) ??
        filtered.find((q) => q.tracked) ??
        filtered[0]
    );
}
