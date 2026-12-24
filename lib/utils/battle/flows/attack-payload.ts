import type { AttackFlowState } from './attack-flow-types';
import { isHit, strikeMode } from './attack-strikes';

import type { AttackData } from '@/types/api';

export function attackPayload(
    s: AttackFlowState,
    attackerId: string
): AttackData & { endTurn: boolean } {
    const serverRoll = s.strikes.some((st) => st.d20 === undefined);

    const manual = s.mode !== 'normal' && s.strikes.some((st) => !st.forced);

    const base = {
        attackerId,
        attackId: s.attackId,
        ...(s.offHand && { secondary: true }),
        ...(s.inspiration && { rerollToken: true }),
        ...(s.cunningStrike && { riders: s.cunningStrike }),
        ...(manual && { rollMode: s.mode }),
        endTurn: false,
    };

    if (s.strikes.length === 1) {
        const [st] = s.strikes;

        const mode = strikeMode(s, st);

        return {
            ...base,
            targetIds: [st.targetId],
            ...(serverRoll ? { serverRoll } : { attackRoll: st.d20 }),
            ...(st.second !== undefined &&
                s.judge !== 'server' &&
                mode === 'advantage' && { advantageRoll: st.second }),
            ...(st.second !== undefined &&
                s.judge !== 'server' &&
                mode === 'disadvantage' && { disadvantageRoll: st.second }),
            ...(s.system && { system: s.system }),
            ...(s.system &&
                s.judge === 'server' &&
                st.second !== undefined &&
                !serverRoll && { secondRoll: st.second }),
            damageRolls: isHit(st) ? st.damage : [],
        } as AttackData & { endTurn: boolean };
    }

    const hits = s.strikes.filter(isHit);

    return {
        ...base,
        targetIds: s.strikes.map((st) => st.targetId),
        ...(serverRoll
            ? { serverRoll }
            : { attackRolls: s.strikes.map((st) => st.d20 ?? 0) }),
        ...(s.judge !== 'server' &&
            s.strikes.some((st) => st.second !== undefined) && {
                secondRolls: s.strikes.map((st) => st.second ?? null),
            }),
        damageRolls: hits.flatMap((st) => st.damage),
    } as AttackData & { endTurn: boolean };
}
