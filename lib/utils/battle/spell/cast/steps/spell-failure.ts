import { textRef } from '@/lib/i18n/translate/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import type { BattleParticipant } from '@/types/battle';

/** A 100% verbal-only failure flag rejects V spells up front, so no slot is spent. */
export function verbalCastBlocked(
    caster: BattleParticipant,
    participants: BattleParticipant[],
    spell: { components?: { v?: boolean } }
): boolean {
    return (
        !!spell.components?.v &&
        findFlags(
            withSelf(participants, caster),
            caster.basicInfo.id,
            'spellFailure'
        ).some((f) => f.verbalOnly && f.percent >= 100)
    );
}

/** Rolls the caster's `spellFailure` flags; a failed gesture ends the cast after its cost is paid */
export function spellGesturesFail(
    state: SpellCastState,
    own: { isDMCast?: boolean; isLegendaryCast?: boolean } = {}
): boolean {
    if (own.isDMCast || own.isLegendaryCast) return false;

    const { flow, spell, caster } = state;

    const flags = findFlags(
        withSelf(flow.ps, caster),
        caster.basicInfo.id,
        'spellFailure'
    ).filter(
        (f) =>
            (!f.somaticOnly || spell.components?.s) &&
            (!f.verbalOnly || spell.components?.v)
    );

    const failing = flags.find((f) => flow.ctx.rng() * 100 < f.percent);

    if (!failing) return false;

    flow.messages.push(
        textRef('battleActions.spell.gesturesFailed', {
            name: caster.basicInfo.name,
            spell: spell.name,
            percent: failing.percent,
        })
    );

    return true;
}
