import { ParticipantSourceType } from '@/lib/constants/battle';
import {
    CALL_TOKEN_CAM_MAX,
    CALL_TOKEN_CAM_MIN_PX,
    CALL_TOKEN_CAM_OFF_PX,
} from '@/lib/constants/call';
import { isRealPlayer } from '@/lib/utils/battle/participant/control-ownership';
import type { BattleParticipant } from '@/types/battle';
import type { CallCameraFeeds } from '@/types/call';

export const tokenCameraUserId = (
    p: BattleParticipant,
    dmUserId: string | null
): string | null => {
    const { sourceType, controlledBy } = p.basicInfo;

    if (
        sourceType !== ParticipantSourceType.CHARACTER ||
        !controlledBy ||
        !isRealPlayer(p, dmUserId) ||
        p.battleData.summonedBy ||
        p.battleData.activeEffects.some((e) => e.charmOrigin)
    )
        return null;

    return controlledBy;
};

export const cameraMinPx = (wasOn: boolean) =>
    wasOn ? CALL_TOKEN_CAM_OFF_PX : CALL_TOKEN_CAM_MIN_PX;

export type TokenCameraCandidate = {
    participant: BattleParticipant;
    portraitPx: number;
};

/** Biggest portraits first, ties by id, so every render picks the same tokens. */
export function pickCameraTokens(
    candidates: readonly TokenCameraCandidate[],
    feeds: CallCameraFeeds,
    opts: { dmUserId: string | null; previous?: ReadonlySet<string> }
): Map<string, string> {
    const picked = new Map<string, string>();

    if (!feeds.size) return picked;

    const eligible = candidates
        .map(({ participant, portraitPx }) => ({
            id: participant.basicInfo.id,
            userId: tokenCameraUserId(participant, opts.dmUserId),
            portraitPx,
        }))
        .filter(
            (c): c is typeof c & { userId: string } =>
                c.userId !== null &&
                c.portraitPx >= cameraMinPx(!!opts.previous?.has(c.id)) &&
                feeds.has(c.userId)
        )
        .sort(
            (a, b) => b.portraitPx - a.portraitPx || a.id.localeCompare(b.id)
        );

    for (const c of eligible.slice(0, CALL_TOKEN_CAM_MAX))
        picked.set(c.id, c.userId);

    return picked;
}
