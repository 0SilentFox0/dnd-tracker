import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { ForcedActionKind } from '@/lib/utils/abilities/schema/kinds';
import { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { BattleParticipant } from '@/types/battle';

const FORCED_SKIPS_TURN: ReadonlySet<ForcedActionKind> = new Set([
    'halt',
    'drop',
    'prone',
]);

export const forcedSkipsTurn = (a: ForcedActionKind | undefined): boolean =>
    a !== undefined && FORCED_SKIPS_TURN.has(a);

/** Someone who is up but whose effects take the turn away */
export function losesTurn(p: BattleParticipant): boolean {
    if (!isActive(p)) return false;

    const offMap = offMapOf(p);

    return (
        (hasEffectMarker(p, 'disable_melee_attacks') &&
            hasEffectMarker(p, 'disable_ranged_attacks') &&
            hasEffectMarker(p, 'disable_spell_casting')) ||
        forcedSkipsTurn(p.battleData.forcedAction?.action) ||
        (offMap?.mode === 'banish' && !offMap.escape)
    );
}

export function berserkBonusOf(p: BattleParticipant): number | undefined {
    return p.battleData.activeEffects
        .flatMap((e) =>
            e.effects.filter((d) => d.type === 'berserk').map((d) => d.value)
        )
        .at(0);
}

/** Berserk and a forced attack play the turn themselves */
export const actsOnItsOwn = (p: BattleParticipant): boolean =>
    berserkBonusOf(p) !== undefined ||
    p.battleData.forcedAction?.action === 'attackRandom';
