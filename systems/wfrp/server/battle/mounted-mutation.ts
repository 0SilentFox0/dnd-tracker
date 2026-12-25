import { z } from 'zod';

import { participantStats } from '../../rules/combat/participant';
import { wfrpState, withWfrpState } from '../../rules/state';
import { requireCanon } from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CombatStatus } from '@/lib/constants/battle';
import {
    type BattleMutationContext,
    BattleRuleError,
    dmEvent,
    findParticipant,
    lineText,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

export const mountedSchema = z
    .object({
        participantId: z.string().min(1),
        mountId: z.string().min(1).optional(),
    })
    .strict();

export type MountedBody = z.infer<typeof mountedSchema>;

const invalid = () =>
    new BattleRuleError('invalid_target', API_ERRORS.MEMBER_NOT_FOUND);

// An ally, alive, not carrying another, other than the rider, and not itself ridden by the rider's own mount chain
function canCarry(
    all: BattleParticipant[],
    rider: BattleParticipant,
    mount: BattleParticipant
): boolean {
    if (
        mount === rider ||
        mount.basicInfo.side !== rider.basicInfo.side ||
        mount.combatStats.status === CombatStatus.DEAD ||
        mount.combatStats.currentHp <= 0 ||
        all.some(
            (p) =>
                p !== rider &&
                p.combatStats.status !== CombatStatus.DEAD &&
                wfrpState(p).mounted?.mountId === mount.basicInfo.id
        )
    )
        return false;

    const seen = new Set<string>();

    for (
        let id = wfrpState(mount).mounted?.mountId;
        id && !seen.has(id);
        id = wfrpState(findParticipant(all, id) ?? mount).mounted?.mountId
    ) {
        if (id === rider.basicInfo.id) return false;

        seen.add(id);
    }

    return true;
}

/** DM switch: seats a rider on a mount (or dismounts it); positions are not synced (p168) */
export function mountedMutation(
    ctx: BattleMutationContext,
    body: MountedBody
): MutationResult {
    requireCanon(ctx);

    const rider = findParticipant(ctx.participants, body.participantId);

    const mount = body.mountId
        ? findParticipant(ctx.participants, body.mountId)
        : undefined;

    if (
        !rider ||
        (body.mountId && (!mount || !canCarry(ctx.participants, rider, mount)))
    )
        throw invalid();

    if (!mount && !wfrpState(rider).mounted)
        return {
            participants: ctx.participants,
            pending: ctx.pending,
            events: [],
        };

    const next = withWfrpState(rider, {
        mounted: mount
            ? {
                  mountId: mount.basicInfo.id,
                  sb: participantStats(mount)?.sb ?? 0,
              }
            : undefined,
    });

    const line = mount
        ? textRef('battleWfrp.log.mounted', {
              name: rider.basicInfo.name,
              mount: mount.basicInfo.name,
          })
        : textRef('battleWfrp.log.dismounted', { name: rider.basicInfo.name });

    return {
        participants: ctx.participants.map((p) => (p === rider ? next : p)),
        pending: ctx.pending,
        events: [
            dmEvent(ctx.scene.round, lineText([line], '; '), [
                {
                    participantId: rider.basicInfo.id,
                    participantName: rider.basicInfo.name,
                },
            ]),
        ],
    };
}
