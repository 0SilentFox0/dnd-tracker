import type { Prisma } from '@prisma/client';

import { initAmmo } from '@/lib/utils/battle/ammo';
import type { EquippedArtifactRow } from '@/lib/utils/battle/participant/sources/extract-artifacts';
import { extractAttacksFromCharacter } from '@/lib/utils/battle/participant/sources/extract-attacks';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import { normalizeItems } from '@/lib/utils/inventory/items';
import { attunedRefs } from '@/lib/utils/items/resolve';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack } from '@/types/battle';

export function extractCharacterAttacks(a: {
    character: CharacterFromPrisma;
    artifactRows: EquippedArtifactRow[];
    artifactsById: Record<string, Prisma.ArtifactGetPayload<object>>;
    classMode: boolean;
    rules: Ruleset;
}): BattleAttack[] {
    const { character, artifactRows, artifactsById, classMode, rules } = a;

    const { attacksOf } = ruleSystemOf(rules).combat;

    return extractAttacksFromCharacter(
        character,
        artifactsById,
        rules.defaultAttacks,
        {
            classMode,
            items: {
                enabled: rules.items.enabled,
                attuned: attunedRefs(character.inventory),
            },
            ...(attacksOf && {
                attacksOf: () =>
                    attacksOf({
                        rows: artifactRows,
                        rules,
                        characteristics: character.characteristics,
                    }),
            }),
        }
    );
}

export const ammoOf = (attacks: BattleAttack[]) => {
    const ammo = initAmmo(attacks);

    return ammo ? { ammo } : {};
};

export function equipmentGearOf(
    character: CharacterFromPrisma,
    artifactRows: EquippedArtifactRow[],
    artifactsById: Record<string, { systemStats: unknown }>,
    rules: Ruleset
) {
    const equipment = ruleSystemOf(rules).equipment;

    const gear = equipment?.armourAp(
        artifactRows
            .filter((r) => !r.carried)
            .map(({ row, slot }) => ({ slot, systemStats: row.systemStats })),
        rules
    );

    if (!equipment?.burden || !gear) return gear;

    const inv = character.inventory;

    const input = {
        rows: artifactRows.map(({ row, slot, carried }) => ({
            id: row.id,
            slot,
            systemStats: row.systemStats,
            ...(carried && { carried }),
        })),
        specials: normalizeItems(inv?.items).flatMap((i) => {
            const row = i.artifactId ? artifactsById[i.artifactId] : undefined;

            return row
                ? [
                      {
                          id: i.id,
                          artifactId: i.artifactId,
                          systemStats: row.systemStats,
                          quantity: i.quantity,
                      },
                  ]
                : [];
        }),
        coins: (inv?.gold ?? 0) + (inv?.silver ?? 0) + (inv?.copper ?? 0),
        characteristics: character.characteristics,
        rules,
    };

    const burden = equipment.burden(input);

    const load = equipment.burdenLoad?.(input);

    return {
        ...gear,
        ...(burden > 0 && { burden }),
        ...(load && { load }),
    };
}
