import { countsForSide, whoMatches } from './subjects';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { isDown, isUp } from '@/lib/utils/battle/participant/state';
import { originalSide } from '@/lib/utils/battle/turn/victory/original-side';
import { hpRatio } from '@/lib/utils/battle/view/health';
import type { BattleParticipant } from '@/types/battle';
import type { PlanEvent } from '@/types/battle/plan';

export interface PlanFrame {
    participants: BattleParticipant[];
    round: number;
    turnIndex: number;
}

export type DetectedEvent =
    | { type: 'roundStart' | 'roundEnd'; round: number }
    | { type: 'turnStart'; participantId: string }
    | { type: 'hpCrossBelow'; participantId: string; from: number; to: number }
    | { type: 'down' | 'dead'; participantId: string }
    | { type: 'aliveCount'; side: 'ally' | 'enemy'; from: number; to: number };

const SIDES = [
    ['ally', ParticipantSide.ALLY],
    ['enemy', ParticipantSide.ENEMY],
] as const;

const percentOf = (p: BattleParticipant): number => hpRatio(p) * 100;

const aliveCount = (frame: PlanFrame, side: ParticipantSide): number =>
    frame.participants.filter(
        (p) => countsForSide(p) && isUp(p) && originalSide(p) === side
    ).length;

export function detectEvents(
    before: PlanFrame,
    after: PlanFrame
): DetectedEvent[] {
    const events: DetectedEvent[] = [];

    for (let r = before.round; r < after.round; r++) {
        events.push({ type: 'roundEnd', round: r });
        events.push({ type: 'roundStart', round: r + 1 });
    }

    const current = after.participants[after.turnIndex];

    const previous = before.participants[before.turnIndex];

    if (
        current &&
        (after.round !== before.round ||
            current.basicInfo.id !== previous?.basicInfo.id)
    )
        events.push({
            type: 'turnStart',
            participantId: current.basicInfo.id,
        });

    const prev = new Map(before.participants.map((p) => [p.basicInfo.id, p]));

    for (const p of after.participants) {
        const old = prev.get(p.basicInfo.id);

        if (!old) continue;

        const participantId = p.basicInfo.id;

        const from = percentOf(old);

        const to = percentOf(p);

        if (from !== to)
            events.push({ type: 'hpCrossBelow', participantId, from, to });

        if (isUp(old) && isDown(p)) events.push({ type: 'down', participantId });

        if (
            old.combatStats.status !== CombatStatus.DEAD &&
            p.combatStats.status === CombatStatus.DEAD
        )
            events.push({ type: 'dead', participantId });
    }

    for (const [side, value] of SIDES) {
        const from = aliveCount(before, value);

        const to = aliveCount(after, value);

        if (from !== to) events.push({ type: 'aliveCount', side, from, to });
    }

    return events;
}

export function eventMatches(
    when: PlanEvent,
    events: DetectedEvent[],
    after: PlanFrame
): boolean {
    const byId = (id: string) =>
        after.participants.find((p) => p.basicInfo.id === id);

    return events.some((e) => {
        switch (when.type) {
            case 'roundStart':
            case 'roundEnd':
                return e.type === when.type && e.round === when.round;
            case 'turnStart':
                return (
                    e.type === 'turnStart' &&
                    e.participantId === when.participantId
                );
            case 'hpCrossBelow': {
                if (e.type !== 'hpCrossBelow') return false;

                const p = byId(e.participantId);

                return (
                    !!p &&
                    e.from > when.percent &&
                    e.to <= when.percent &&
                    whoMatches(when.who, p)
                );
            }
            case 'down':
            case 'dead': {
                if (e.type !== when.type) return false;

                const p = byId(e.participantId);

                return !!p && whoMatches(when.who, p);
            }
            case 'aliveAtMost':
                return (
                    e.type === 'aliveCount' &&
                    e.side === when.side &&
                    e.from > when.count &&
                    e.to <= when.count
                );
        }
    });
}
