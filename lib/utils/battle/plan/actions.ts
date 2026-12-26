import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    applyBackground,
    applyMotion,
    applyTerrainCells,
    applyWeather,
    canonicalCells,
} from '@/lib/utils/battle/map-ops/scene-ops';
import { placeAtCells, revealReserve } from '@/lib/utils/battle/participant/presence/reveal';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { dmEvent } from '@/lib/utils/battle/store';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { PlanAction } from '@/types/battle/plan';
import type { BattleAudioCommand } from '@/types/media/audio';
import type { TextRef } from '@/types/text';

export interface PlanCtx {
    round: number;
    turnIndex: number;
    map: BattleMapConfig | null;
    rules: Ruleset;
    rng: Rng;
    seq: number;
    newId(): string;
}

export interface PlanSideEffects {
    audio?: BattleAudioCommand;
}

export interface ApplyOutcome {
    result: MutationResult;
    effects: PlanSideEffects;
    skipped?: TextRef;
}

const skip = (
    result: MutationResult,
    ctx: PlanCtx,
    reason: TextRef
): ApplyOutcome => {
    const line = textRef('battleLog.dm.planSkipped', { reason });

    return {
        result: {
            ...result,
            events: [
                ...result.events,
                dmEvent(ctx.round, line, undefined, undefined, undefined, {
                    dmOnly: true,
                }),
            ],
        },
        effects: {},
        skipped: line,
    };
};

const withMap = (result: MutationResult, map: BattleMapConfig): MutationResult => ({
    ...result,
    scene: { ...result.scene, map },
});

export function applyPlanAction(
    result: MutationResult,
    action: PlanAction,
    ctx: PlanCtx
): ApplyOutcome {
    const map = currentMapOf(result.scene, ctx.map);

    const noMap = () =>
        skip(result, ctx, textRef('battleLog.dm.planSkipNoMap'));

    switch (action.type) {
        case 'weather':
            return map
                ? { result: withMap(result, applyWeather(map, action.weather)), effects: {} }
                : noMap();
        case 'motion':
            return map
                ? { result: withMap(result, applyMotion(map, action.motion)), effects: {} }
                : noMap();
        case 'background':
            return map
                ? { result: withMap(result, applyBackground(map, action.url)), effects: {} }
                : noMap();
        case 'terrain': {
            if (!map) return noMap();

            const painted = applyTerrainCells(
                map,
                result.participants,
                canonicalCells(action.cells),
                {
                    kind: action.kind,
                    label: action.label,
                    rounds: action.rounds,
                    damage: action.damage?.dice
                        ? { dice: action.damage.dice, type: action.damage.type }
                        : undefined,
                },
                ctx.round
            );

            if (painted.kept.length === 0)
                return skip(
                    result,
                    ctx,
                    textRef('battleLog.dm.planSkipTerrain')
                );

            return { result: withMap(result, painted.map), effects: {} };
        }
        case 'audio':
            return {
                result,
                effects: {
                    audio: action.trackId
                        ? { action: 'play', trackId: action.trackId }
                        : { action: 'stop' },
                },
            };
        case 'message':
            return {
                result: {
                    ...result,
                    events: [
                        ...result.events,
                        dmEvent(
                            ctx.round,
                            textRef('battleLog.dm.planMessage', {
                                text: action.text,
                            }),
                            undefined,
                            undefined,
                            undefined,
                            {
                                dmOnly:
                                    action.audience === 'dm' ? true : undefined,
                            }
                        ),
                    ],
                },
                effects: {},
            };
        case 'revealReserve': {
            const out = revealReserve(
                {
                    participants: result.participants,
                    pending: result.pending,
                    turnIndex: ctx.turnIndex,
                    round: ctx.round,
                    map,
                    rules: ctx.rules,
                    rng: ctx.rng,
                },
                action.participantIds,
                { strict: false }
            );

            const placed =
                action.cells?.length && map
                    ? placeAtCells(
                          map,
                          out.participants,
                          out.revealed,
                          canonicalCells(action.cells)
                      )
                    : out.participants;

            const next: MutationResult = {
                ...result,
                participants: placed,
                pending: out.pending,
                events: [...result.events, ...out.events],
            };

            if (out.missing.length === 0) return { result: next, effects: {} };

            return skip(
                next,
                ctx,
                textRef('battleLog.dm.planSkipMissing', {
                    count: out.missing.length,
                })
            );
        }
    }
}
