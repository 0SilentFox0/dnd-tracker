import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import { currentHp } from '@/lib/utils/characters/resources/hp';
import { levelUpAvailable } from '@/lib/utils/characters/xp';
import type { CharacterListItem } from '@/types/characters';

type HpRules = Parameters<typeof characterBaseHp>[1];

/** Hit points and the level-up mark as the list card of a hero shows them */
export function heroCardFigures(
    character: CharacterListItem,
    {
        rules,
        entries,
        progression,
        maxLevel,
    }: {
        rules: HpRules['rules'] | undefined;
        entries: HpRules['entries'];
        /** Absent in a system without levels, or while it loads */
        progression: Parameters<typeof levelUpAvailable>[0] | undefined;
        maxLevel: number;
    }
) {
    const ooc = rules?.outOfCombat;

    const maxHp =
        character.maxHp ??
        (rules
            ? characterBaseHp(character, {
                  entries,
                  rules,
                  characteristics: character.characteristics,
              }).total
            : null);

    const hp =
        maxHp !== null && ooc?.persistResources && character.resources
            ? currentHp(character.resources, maxHp)
            : maxHp;

    const levelReady =
        !!progression &&
        !!ooc?.xp &&
        levelUpAvailable(
            progression,
            { level: character.level, experience: character.experience ?? 0 },
            maxLevel
        );

    return { maxHp, hp, levelReady };
}
