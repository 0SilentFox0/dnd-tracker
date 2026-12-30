import { finishTurnEffects } from './end-turn-cleanup';

import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
    takesTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { tickReload } from '@/lib/utils/battle/ammo';
import {
    emitAndSettle,
    saveResolvedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { logFields } from '@/lib/utils/battle/log/lines';
import { regurgitateAtTurnEnd } from '@/lib/utils/battle/participant/presence/swallow';
import { zoneTurnEnd } from '@/lib/utils/battle/spell/zones/schedule';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { tickCasterClocks } from '@/lib/utils/battle/turn/caster-clock';
import { tickDots } from '@/lib/utils/battle/turn/start/dot-tick';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

interface TurnEndEnv {
    rng: () => number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

/** Everything the end of a turn does to the one who ends it: triggers, zones, dots, saves and expired effects. */
export function endTurnOf(
    ending: BattleParticipant,
    participants: BattleParticipant[],
    scene: BattleSceneState,
    { rng, map, rules }: TurnEndEnv
): {
    participants: BattleParticipant[];
    map?: BattleMapConfig | null;
    actions: BattleAction[];
} {
    const { round } = scene;

    const id = ending.basicInfo.id;

    const order = replaceParticipant(
        participants,
        economyOf(rules).expire(ending)
    );

    if (!takesTurn(ending, round))
        return { participants: order, map, actions: [] };

    const actions: BattleAction[] = [];

    const log = (messages: LogLine[]) => {
        if (messages.length > 0)
            actions.push(turnEndAction(ending, scene, messages));
    };

    const ended = runAbilities(
        order,
        { type: 'turnEnd', actorId: id },
        { round, rng, map, rules }
    );

    log(ended.messages);

    const zoned = zoneTurnEnd({
        map,
        participants: ended.participants,
        actorId: id,
        round,
        rng,
        rules,
    });

    log(zoned.messages);

    const ctx = { round, rng, map: zoned.map, rules };

    const dots = tickDots(zoned.participants, id, { tick: 'turnEnd' }, ctx);

    log(dots.messages);

    const spat = regurgitateAtTurnEnd(dots.participants, ctx);

    log(spat.messages);

    const finished = finishTurnEffects(
        findParticipant(spat.participants, id) ?? ending,
        { participants: spat.participants, ...ctx }
    );

    const settled = settleEndSaves(
        applyRollUses(
            replaceParticipant(
                spat.participants,
                tickReload(finished.participant)
            ),
            finished.rollUses,
            round
        ),
        id,
        finished.saveResults,
        ctx
    );

    settled.messages.forEach(log);
    log(finished.messages);

    if (finished.expired.length > 0)
        log([
            textRef('battleLog.turn.effectsEnded', {
                names: joinLines(finished.expired, ', '),
            }),
        ]);

    const clocks = tickCasterClocks(settled.participants, id, 'turnEnd');

    log(clocks.messages);

    return { participants: clocks.participants, map: zoned.map, actions };
}

/** Events of the end-of-turn saves and the dots a failed one ticks; one group of lines per step. */
function settleEndSaves(
    order: BattleParticipant[],
    targetId: string,
    saves: ReturnType<typeof finishTurnEffects>['saveResults'],
    ctx: TurnEndEnv & { round: number }
): { participants: BattleParticipant[]; messages: LogLine[][] } {
    const messages: LogLine[][] = [];

    let participants = order;

    for (const save of saves) {
        const fired = emitAndSettle(
            participants,
            saveResolvedEvent({
                actorId: save.sourceId ?? null,
                targetId,
                ability: save.ability,
                success: save.success,
                degree: save.degree,
            }),
            ctx
        );

        if (fired) {
            participants = fired.participants;
            messages.push(fired.messages);
        }

        if (save.success) continue;

        const failed = tickDots(
            participants,
            targetId,
            { tick: 'failedSave', anchorId: save.effectId },
            ctx
        );

        participants = failed.participants;
        messages.push(failed.messages);
    }

    return { participants, messages };
}

/** A row of the log about the turn of `p`, with no targets and no changes of hit points */
export function turnLogAction(
    p: BattleParticipant,
    scene: BattleSceneState,
    row: { id: string; actionIndex: number; lines: LogLine | LogLine[] }
): BattleAction {
    return {
        id: `${row.id}-${p.basicInfo.id}-${Date.now()}`,
        battleId: scene.id,
        round: scene.round,
        actionIndex: row.actionIndex,
        timestamp: new Date(),
        actorId: p.basicInfo.id,
        actorName: p.basicInfo.name,
        actorSide: p.basicInfo.side,
        actionType: 'ability',
        targets: [],
        actionDetails: {},
        ...logFields(row.lines),
        hpChanges: [],
        isCancelled: false,
    };
}

export const turnEndAction = (
    p: BattleParticipant,
    scene: BattleSceneState,
    messages: LogLine[]
): BattleAction =>
    turnLogAction(p, scene, {
        id: 'triggers-turn-end',
        actionIndex: 0,
        lines: [textRef('battleLog.triggers.turnEnd'), ...messages],
    });
