import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import type { MOVEMENT_MODES } from '@/lib/utils/abilities/schema/kinds';
import type { BattleParticipant } from '@/types/battle';

export type MovementMode = (typeof MOVEMENT_MODES)[number];

export type MovementModes = Partial<Record<MovementMode, number | true>>;

const numeric = (v: number | true | undefined, walk: number) =>
    v === true ? walk : (v ?? 0);

const larger = (a: number | true | undefined, b: number | true, walk: number) =>
    a === undefined || numeric(b, walk) > numeric(a, walk) ? b : a;

export function movementModes(
    p: BattleParticipant,
    participants: BattleParticipant[] = [p]
): MovementModes {
    const walk = p.combatStats.speed;

    const out: MovementModes = {};

    const { fly, swim, climb, hover } = p.battleData.movement ?? {};

    if (fly && fly > 0) out.fly = fly;

    if (swim && swim > 0) out.swim = swim;

    if (climb && climb > 0) out.climb = climb;

    if (hover) out.hover = true;

    const { entries } = collectModifiers(
        participants.some((x) => x.basicInfo.id === p.basicInfo.id)
            ? participants
            : [p, ...participants],
        p.basicInfo.id,
        { systemKind: 'movementMode' }
    );

    for (const { effect } of entries) {
        if (effect?.kind !== 'movementMode') continue;

        const value = effect.mode === 'hover' ? true : (effect.feet ?? walk);

        out[effect.mode] = larger(out[effect.mode], value, walk);
    }

    return out;
}

export function canFly(
    p: BattleParticipant,
    participants?: BattleParticipant[]
): boolean {
    return movementModes(p, participants).fly !== undefined;
}

export function flySpeed(
    p: BattleParticipant,
    participants?: BattleParticipant[]
): number {
    const fly = movementModes(p, participants).fly;

    return fly === true ? p.combatStats.speed : (fly ?? 0);
}
