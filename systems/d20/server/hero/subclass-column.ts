import type { CharacterClassEntry } from '@/systems/d20/types/classes';

/** The label of the picked subclasses. With none picked, a name written by hand stays while its classes do. */
export function subclassColumn(
    picked: string | null,
    before: CharacterClassEntry[],
    after: CharacterClassEntry[],
    byHand?: string | null
): { subclass?: string | null } {
    if (picked !== null) return { subclass: picked };

    const removed = before.some(
        (e) => e.subclassId || !after.some((next) => next.classId === e.classId)
    );

    if (byHand !== undefined) return { subclass: byHand };

    return removed ? { subclass: null } : {};
}
