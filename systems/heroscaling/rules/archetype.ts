import type { ParticipantPart } from '@/lib/utils/rules/systems/types';
import { isFiveE } from '@/systems/d20/rules/public';
import { heroArchetype } from '@/systems/heroscaling/constants/archetypes';

export const heroArchetypePart: ParticipantPart<{
    archetype?: string | null;
}> = (p, { row }) => {
    const archetype = heroArchetype(
        isFiveE(p) ? null : row.archetype
    );

    return {
        ...p,
        abilities: {
            ...p.abilities,
            meleeMultiplier: archetype.melee,
            rangedMultiplier: archetype.ranged,
            magicMultiplier: archetype.magic,
            archetypeKey: archetype.key ?? 'universal',
        },
    };
};
