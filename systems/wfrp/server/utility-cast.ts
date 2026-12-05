import type { SystemServer } from '@/lib/server/systems/types';
import { applyWfrpBodyEffects } from '@/systems/wfrp/rules/magic/body-effects';
import {
    isPendingEmpty,
    mergePending,
    pendingOf,
} from '@/systems/wfrp/rules/magic/spell-state';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

/** Out of combat the caster is the only target; body effects queue into `resources.wfrpPending` */
export const wfrpUtilityCast: NonNullable<SystemServer['utilityCast']> = ({
    participant,
    effects,
    sl,
    resources,
    rules,
}) => {
    const id = participant.basicInfo.id;

    const { currentHp, maxHp } = participant.combatStats;

    const fresh = withWfrpState(participant, { pending: undefined });

    const { participants } = applyWfrpBodyEffects([fresh], effects, {
        casterId: id,
        targetIds: [id],
        woundedIds: currentHp < maxHp ? [id] : [],
        sl,
        round: 0,
        rules,
        rng: Math.random,
    });

    const added = wfrpState(participants[0]).pending ?? {};

    if (isPendingEmpty(added)) return undefined;

    return { wfrpPending: mergePending(pendingOf(resources), added) };
};
