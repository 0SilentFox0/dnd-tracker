import { CharacterClassesSchema } from '@/lib/schemas/character-classes';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CharacterClassEntry } from '@/types/classes';

/** Stored class rows the rules let the hero play with */
export function heroClassEntries(
    character: { classes: unknown },
    rules: Ruleset
): CharacterClassEntry[] {
    if (!rules.classes.enabled) return [];

    const parsed = CharacterClassesSchema.safeParse(character.classes);

    return parsed.success ? parsed.data : [];
}
