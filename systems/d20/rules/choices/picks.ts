import type { ChoiceRace } from '@/systems/d20/types/choices';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';
import type { Picks } from '@/types/characters/picks';

export const withClassPicks = (
    entries: CharacterClassEntry[],
    classChoices: Record<string, Picks>
): CharacterClassEntry[] =>
    entries.map((e) =>
        classChoices[e.classId] ? { ...e, choices: classChoices[e.classId] } : e
    );

export function withClassSubclasses(
    entries: CharacterClassEntry[],
    subclasses: Record<string, string>
): CharacterClassEntry[] | null {
    if (
        entries.some(
            (e) =>
                e.subclassId &&
                subclasses[e.classId] &&
                subclasses[e.classId] !== e.subclassId
        )
    )
        return null;

    return entries.map((e) =>
        subclasses[e.classId] && !e.subclassId
            ? { ...e, subclassId: subclasses[e.classId] }
            : e
    );
}

export function lineageName(
    race: ChoiceRace | null,
    picks: Picks
): string | null | undefined {
    const lineage = race?.choices.find((c) => c.lineage);

    if (!lineage) return undefined;

    const id = picks[lineage.id]?.[0]?.id;

    return lineage.options?.find((o) => o.id === id)?.name ?? null;
}
