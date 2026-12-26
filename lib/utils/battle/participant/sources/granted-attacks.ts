import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export const GRANTED_ATTACK_PREFIX = 'granted:';

const isGranted = (a: BattleAttack) =>
    a.id?.startsWith(GRANTED_ATTACK_PREFIX) === true;

export function syncGrantedAttacks(p: BattleParticipant): BattleParticipant {
    const current = p.battleData.attacks;

    const wanted = p.battleData.activeEffects.flatMap(
        (e) => e.grantedAttacks ?? []
    );

    const present = current.filter(isGranted);

    if (jsonEqual(present, wanted)) return p;

    return {
        ...p,
        battleData: {
            ...p.battleData,
            attacks: [...current.filter((a) => !isGranted(a)), ...wanted],
        },
    };
}

export function syncAllGrantedAttacks(
    ps: BattleParticipant[]
): BattleParticipant[] {
    const next = ps.map(syncGrantedAttacks);

    return next.some((p, i) => p !== ps[i]) ? next : ps;
}
