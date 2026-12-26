import { inGroup } from './creature-group';
import { traitEffects } from './read';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { CREATURE_TRAITS } from '@/systems/wfrp/rules/traits/kinds';
import type { BattleParticipant } from '@/types/battle';

type CreatureTrait = (typeof CREATURE_TRAITS)[number];

export const hasCreatureTrait = (
    p: BattleParticipant,
    trait: CreatureTrait
): boolean =>
    traitEffects(resolvedAbilitiesOf(p)).some(
        (e) => e.kind === 'wfrpCreature' && e.trait === trait
    );

const isCreatureTrait = (tag: string): tag is CreatureTrait =>
    (CREATURE_TRAITS as readonly string[]).includes(tag);

/** A creature trait, or for non-characters a race or creature type naming the tag (a hero called "Undead Hunter" is not undead) */
export const targetHasTag = (p: BattleParticipant, tag: string): boolean =>
    (isCreatureTrait(tag) && hasCreatureTrait(p, tag)) ||
    (p.basicInfo.sourceType !== ParticipantSourceType.CHARACTER &&
        inGroup(p, tag));

export const isSwarm = (p: BattleParticipant) => hasCreatureTrait(p, 'swarm');

export const isFlier = (p: BattleParticipant) => hasCreatureTrait(p, 'fly');

export const isPainless = (p: BattleParticipant) =>
    hasCreatureTrait(p, 'painless');

export const isUndead = (p: BattleParticipant) => hasCreatureTrait(p, 'undead');

export const hasRegenerate = (p: BattleParticipant): boolean =>
    traitEffects(resolvedAbilitiesOf(p)).some(
        (e) => e.kind === 'wfrpRegenerate'
    );
