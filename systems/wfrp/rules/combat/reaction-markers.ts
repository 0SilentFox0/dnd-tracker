import { hasMarker } from './trade-markers';

import { textRef, upsertLabeled } from '@/lib/utils/battle/kit';
import type { AfterAttackHook } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

export { hasMarker };

export const REACTION_PENDING = 'reactionStrike';

export const REACTION_SPENT = 'reactionSpent';

export const withReactionMarker = (
    p: BattleParticipant,
    marker: typeof REACTION_PENDING | typeof REACTION_SPENT,
    round: number
): BattleParticipant =>
    upsertLabeled(
        p,
        {
            timedKey: `wfrp:${marker}`,
            name: `wfrp.${marker}`,
            label: textRef(`battleWfrp.marker.${marker}`),
            type: 'buff',
            rounds: 1,
            stackable: false,
            effects: [{ type: marker, value: 1 }],
        },
        round
    );

const withoutPending = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: p.battleData.activeEffects.filter(
            (e) => !e.effects.some((x) => x.type === REACTION_PENDING)
        ),
    },
});

/** Reaction Strike: the bearer's queued free blow lands once the charger's attack has resolved */
export const wfrpReactionStrikeAfterAttack: AfterAttackHook = (ctx) => {
    const defender = ctx.participants.find(
        (p) => p.basicInfo.id === ctx.defenderId
    );

    if (!defender || !hasMarker(defender, REACTION_PENDING)) return null;

    const cleared = ctx.participants.map((p) =>
        p.basicInfo.id === ctx.defenderId ? withoutPending(p) : p
    );

    return (
        ctx.counterStrike(false, {
            participants: cleared,
            sceneState: ctx.sceneState,
        }) ?? {
            participants: cleared,
            actions: [],
            sceneState: ctx.sceneState,
        }
    );
};
