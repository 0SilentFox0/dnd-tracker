import { SYSTEM_HERO_SCHEMAS } from '@/lib/schemas/systems-hero';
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

/** Entries of the stored `classes` column; unreadable means none */
export function classEntriesOf(
    classes: unknown,
    classesById: Record<string, GameClassData>
): ResolvedClassEntry[] {
    const entries = SYSTEM_HERO_SCHEMAS.classes.safeParse(classes);

    return entries.success
        ? resolveClassEntries(entries.data, classesById)
        : [];
}
