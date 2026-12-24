import {
    findParticipant,
    isCastCarried,
    removeEffects,
    tagFreshEffects,
    updateParticipant,
} from '@/lib/utils/battle/kit';
import type { RuleSystemSustain } from '@/lib/utils/rules/systems/types';
import { isCanonDispel } from '@/systems/wfrpmagic/rules/dispel';
import {
    type HeldSpell,
    magicState,
    withMagicState,
} from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

export const heldSpellsOf = (p: BattleParticipant): HeldSpell[] =>
    magicState(p).held ?? [];

const withHeld = (p: BattleParticipant, held: HeldSpell[]): BattleParticipant =>
    withMagicState(p, { held: held.length > 0 ? held : undefined });

/** Ends the spell with every effect it left; its zones, objects and forms fall with the hold */
export const endHeldSpell = (
    ps: BattleParticipant[],
    casterId: string,
    castId: string
): BattleParticipant[] =>
    updateParticipant(ps, casterId, (p) =>
        withHeld(
            p,
            heldSpellsOf(p).filter((h) => h.castId !== castId)
        )
    ).map(
        (p) =>
            removeEffects(p, (e) => e.concentrationOf?.castId === castId)
                .participant
    );

/** Lasting canon spells only: they cost the caster nothing to keep, but a persistent Dispel has to know them */
export const WFRP_SUSTAIN: Partial<RuleSystemSustain> = {
    holds: (rules, spell, lasting) =>
        isCanonDispel(rules) &&
        lasting &&
        (spell.casting?.magic?.cn ?? 0) > 0,
    begin: (ps, { casterId, castId, spellName, cn }) => ({
        participants: cn
            ? updateParticipant(ps, casterId, (p) =>
                  withHeld(p, [...heldSpellsOf(p), { castId, spellName, cn }])
              )
            : ps,
        messages: [],
    }),
    tag: (before, after, tag, abilityKey) =>
        tagFreshEffects(before, after, tag, abilityKey).participants,
    anchorLive: (ps, tag) => {
        const caster = tag && findParticipant(ps, tag.casterId);

        return (
            !caster || heldSpellsOf(caster).some((h) => h.castId === tag.castId)
        );
    },
    dropOrphaned: (ps, map, round = 0) => {
        const next = ps.map((p) => {
            const held = heldSpellsOf(p);

            const left = held.filter((h) =>
                isCastCarried(ps, map, h.castId, round)
            );

            return left.length < held.length ? withHeld(p, left) : p;
        });

        return {
            participants: next.some((p, i) => p !== ps[i]) ? next : ps,
            messages: [],
        };
    },
};
