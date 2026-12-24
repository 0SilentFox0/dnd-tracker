import { editionOf } from '../edition';
import { wfrpState, withWfrpState } from '../state';
import { channelShock } from './channel-loss';

import { replaceParticipant } from '@/lib/utils/battle/kit';
import type { DamagedHook } from '@/lib/utils/rules/systems/types';
import type { WfrpCombatExtensions } from '@/systems/wfrp/rules/combat/extension-types';

/** Damage while channelling: the pool is gone, or, canon5e, a Hard Cool test decides (p236) */
export const wfrpLoseChannelled: DamagedHook = (ctx, result) => {
    const { participant } = result;

    if (ctx.amount <= 0 || !wfrpState(participant).channelledSl) return result;

    if (editionOf(ctx.rules).magicModel !== 'canon5e') {
        const dropped = withWfrpState(participant, { channelledSl: undefined });

        return {
            ...result,
            participant: dropped,
            participants: replaceParticipant(result.participants, dropped),
        };
    }

    const { id } = participant.basicInfo;

    const shock = channelShock(result.participants, id, {
        rules: ctx.rules,
        rng: ctx.rng,
        round: ctx.round ?? 0,
    });

    return {
        ...result,
        participant:
            shock.participants.find((p) => p.basicInfo.id === id) ??
            participant,
        participants: shock.participants,
        messages: [...result.messages, ...shock.messages],
    };
};

/** A newly applied Condition on a channelling caster calls for the same test (p236) */
export const conditionShock: NonNullable<
    WfrpCombatExtensions['conditionGained']
>[number] = (participants, id, ctx) =>
    editionOf(ctx.rules).magicModel === 'canon5e'
        ? channelShock(participants, id, ctx)
        : { participants, messages: [] };
