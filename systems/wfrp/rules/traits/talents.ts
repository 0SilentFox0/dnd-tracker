import { traitEffects } from './read';

import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import type { TALENT_KINDS } from '@/systems/wfrp/rules/traits/kinds';
import type { Ability } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type WfrpTalent = (typeof TALENT_KINDS)[number];

export const hasTalent = (p: BattleParticipant, talent: WfrpTalent): boolean =>
    traitEffects(resolvedAbilitiesOf(p)).some(
        (e) => e.kind === 'wfrpTalent' && e.talent === talent
    );

/** Rank of a stacking talent: one `wfrpTalent` entry per rank */
export const talentCount = (p: BattleParticipant, talent: WfrpTalent): number =>
    traitEffects(resolvedAbilitiesOf(p)).filter(
        (e) => e.kind === 'wfrpTalent' && e.talent === talent
    ).length;

/** Same check over a hero's passive talent abilities outside a fight */
export const hasTalentIn = (
    abilities: readonly Pick<Ability, 'trigger' | 'effects'>[] | undefined,
    talent: WfrpTalent
): boolean =>
    (abilities ?? []).some(
        (a) =>
            a.trigger.event === 'passive' &&
            a.effects.some(
                (e) =>
                    (e.kind as string) === 'wfrpTalent' &&
                    (e as { talent?: string }).talent === talent
            )
    );
