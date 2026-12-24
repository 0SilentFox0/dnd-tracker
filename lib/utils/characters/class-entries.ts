import type {
    CharacterClassEntry,
    GameClassData,
    ResolvedClassEntry,
} from '@/types/classes';

export function resolveClassEntries(
    entries: CharacterClassEntry[],
    classesById: Record<string, GameClassData>
): ResolvedClassEntry[] {
    return entries.map((entry) => {
        const cls = classesById[entry.classId] ?? null;

        const subclass =
            (entry.subclassId &&
                cls?.subclasses.find((s) => s.id === entry.subclassId)) ||
            null;

        return { ...entry, class: cls, subclass };
    });
}
