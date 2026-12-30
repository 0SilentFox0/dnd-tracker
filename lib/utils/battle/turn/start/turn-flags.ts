import { EffectMarker } from '@/lib/constants/battle';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { effectName } from '@/lib/utils/battle/common/terms';
import { economyOf } from '@/lib/utils/battle/economy/access';
import type { SpendKind } from '@/lib/utils/battle/economy/types';
import { actionsPerTurnPool } from '@/lib/utils/battle/participant/helpers';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function resetTurnFlags(
    updated: BattleParticipant,
    original: BattleParticipant,
    allParticipants: BattleParticipant[],
    rng: Rng,
    rules: Ruleset
): {
    participant: BattleParticipant;
    skippedBy: { name: LogLine; percent: number } | undefined;
} {
    const fresh = updated.battleData.activeEffects.filter(
        (e) => !original.battleData.activeEffects.some((o) => o.id === e.id)
    );

    const source = {
        ...original,
        battleData: {
            ...original.battleData,
            activeEffects: [...original.battleData.activeEffects, ...fresh],
        },
    };

    const skipChances = source.battleData.activeEffects.flatMap((e) =>
        e.effects
            .filter((d) => d.type === EffectMarker.SKIP_ACTION)
            .map((d) => ({ name: effectName(e), percent: d.value }))
    );

    const skippedBy = isActive(updated)
        ? skipChances.find((s) => rng() * 100 < s.percent)
        : undefined;

    const lost: SpendKind[] = [];

    if (skippedBy !== undefined) lost.push('main');

    if (hasEffectMarker(source, EffectMarker.NO_BONUS_ACTION))
        lost.push('minor');

    if (hasEffectMarker(source, EffectMarker.NO_REACTION))
        lost.push('reaction');

    const economy = economyOf(rules);

    const cleared = {
        ...updated,
        battleData: resetTurnState(updated, { rules }),
    };

    // the pool is counted on the participant as the flags of the new turn leave it
    const flagged = economy.reset(cleared, { rules, lost, extra: 0 });

    return {
        participant: economy.reset(cleared, {
            rules,
            lost,
            extra: isActive(flagged)
                ? actionsPerTurnPool(flagged, allParticipants)
                : 0,
            take: ruleSystemOf(rules).combat.turn?.actionsLost?.(
                cleared,
                rules
            ),
        }),
        skippedBy,
    };
}
