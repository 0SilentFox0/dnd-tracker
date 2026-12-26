import type { Ruleset } from '@/lib/utils/battle/kit';
import { CharacterClassesSchema } from '@/systems/d20/rules/classes/entries-schema';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';

/** Stored class rows the rules let the hero play with */
export function heroClassEntries(
    character: { classes: unknown },
    rules: Ruleset
): CharacterClassEntry[] {
    if (!rules.classes.enabled) return [];

    const parsed = CharacterClassesSchema.safeParse(character.classes);

    return parsed.success ? parsed.data : [];
}
