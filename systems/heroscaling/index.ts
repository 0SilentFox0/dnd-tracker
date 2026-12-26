import { heroArchetypePart } from './rules/archetype';
import { heroLevelDamage } from './rules/damage';
import { heroDamageScale } from './rules/damage-scale';
import { heroDicePart } from './rules/dice';
import { heroMaxHp } from './rules/max-hp';

import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const HEROSCALING_MODULE = defineAddon<RuleSystemDefinition>((prev) => ({
    progression: { maxHp: heroMaxHp(prev.progression.maxHp) },
    combat: { damageParts: [heroLevelDamage], damageScale: heroDamageScale },
    participant: { fromCharacter: [heroDicePart, heroArchetypePart] },
    stats: { columns: [{ owns: ['archetype'] }] },
    identity: { archetypes: HERO_KINDS },
}));
