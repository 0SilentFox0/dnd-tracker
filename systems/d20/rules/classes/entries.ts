import { D20_HERO_SCHEMAS } from '../hero-fields';

import type {
    CharacterClassEntry,
    D20ClassMode,
    GameClassData,
    ResolvedClassEntry,
} from '@/systems/d20/types/classes';
import type {
    HeroClassEntry,
    HeroClassMode,
    HeroClassRow,
    StoredClassEntry,
} from '@/types/characters/hero-classes';

/** What the core hands back to the base was built by the base */
export const d20Entries = (
    entries: readonly HeroClassEntry[]
): readonly ResolvedClassEntry[] => entries as readonly ResolvedClassEntry[];

/** The stored column as the base wrote it */
export const d20StoredEntries = (
    entries: readonly StoredClassEntry[]
): CharacterClassEntry[] => entries as CharacterClassEntry[];

export const d20ClassMode = (mode: HeroClassMode): D20ClassMode =>
    mode as D20ClassMode;

export const d20ClassTable = (
    byId: Record<string, HeroClassRow>
): Record<string, GameClassData> => byId as Record<string, GameClassData>;

export const d20Class = (row: HeroClassRow | null): GameClassData | null =>
    row as GameClassData | null;

export function resolveClassEntries(
    entries: readonly (StoredClassEntry & { subclassId?: string | null })[],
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
    const entries = D20_HERO_SCHEMAS.classes.safeParse(classes);

    return entries.success
        ? resolveClassEntries(entries.data, classesById)
        : [];
}
