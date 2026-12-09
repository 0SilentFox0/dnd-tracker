import { textRef, upsertLabeled } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

export const TRADE_MARKERS = ['beaten', 'distracted', 'inFighting'] as const;

export type TradeMarker = (typeof TRADE_MARKERS)[number];

export const TRADE_MARKER_ROUNDS = 2;

export const hasMarker = (p: BattleParticipant, type: string): boolean =>
    p.battleData.activeEffects.some((e) =>
        e.effects.some((x) => x.type === type)
    );

export const isBeaten = (p: BattleParticipant) => hasMarker(p, 'beaten');

export const isDistracted = (p: BattleParticipant) =>
    hasMarker(p, 'distracted');

export const isInFighting = (p: BattleParticipant) =>
    hasMarker(p, 'inFighting');

export const withTradeMarker = (
    p: BattleParticipant,
    marker: TradeMarker,
    by: string,
    round: number
): BattleParticipant =>
    upsertLabeled(
        p,
        {
            timedKey: `wfrp:${marker}:${by}`,
            name: `wfrp.${marker}`,
            label: textRef(`battleWfrp.marker.${marker}`),
            type: 'debuff',
            rounds: TRADE_MARKER_ROUNDS,
            stackable: false,
            effects: [{ type: marker, value: 1 }],
        },
        round
    );

export const withoutTradeMarker = (
    p: BattleParticipant,
    marker: TradeMarker
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: p.battleData.activeEffects.filter(
            (e) => !e.effects.some((x) => x.type === marker)
        ),
    },
});
