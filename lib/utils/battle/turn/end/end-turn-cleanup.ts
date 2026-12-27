import { endOutOfSight } from './out-of-sight';

import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { RollModUse } from '@/lib/utils/abilities/engine/core/run/usage';
import { restoreCharm } from '@/lib/utils/abilities/engine/effects/charm';
import { restackConditions } from '@/lib/utils/battle/conditions/query';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { savesOf } from '@/lib/utils/battle/saves/access';
import type { SaveEndsEntry } from '@/lib/utils/battle/saves/types';
import { countDownAtTurnEnd } from '@/lib/utils/battle/turn/effects';
import { runTurnHooks } from '@/lib/utils/battle/turn/hooks';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface SaveEndsContext {
    participants: BattleParticipant[];
    round?: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    rng: () => number;
}

/** `saves` rolls save-ends; `hookEnv` (defaults to `saves`) lets the rules' turn-end hooks run without rolling them. Without either, no hooks run. */
export function finishTurnEffects(
    source: BattleParticipant,
    saves?: SaveEndsContext,
    hookEnv: SaveEndsContext | undefined = saves
): {
    participant: BattleParticipant;
    expired: LogLine[];
    messages: LogLine[];
    saveResults: SaveEndsEntry[];
    rollUses: RollModUse[];
} {
    const rolled = saves
        ? savesOf(saves.rules).rollEnds(
              source,
              saves.participants,
              saves.rules,
              saves.rng,
              saves.round,
              saves.map
          )
        : { participant: source, messages: [], results: undefined, uses: undefined };

    let p = rolled.participant;

    const sight = saves ?? hookEnv;

    if (sight) {
        const out = endOutOfSight(p, sight.participants, sight.rules, sight.map);

        p = out.participant;
        rolled.messages.push(...out.messages);
    }

    const endHooks =
        hookEnv && ruleSystemOf(hookEnv.rules).combat.turn?.onTurnEnd;

    if (hookEnv && endHooks) {
        const id = p.basicInfo.id;

        const ended = runTurnHooks(endHooks, {
            participants: replaceParticipant(hookEnv.participants, p),
            id,
            round: hookEnv.round ?? 0,
            rng: hookEnv.rng,
            rules: hookEnv.rules,
        });

        p = findParticipant(ended.participants, id) ?? p;
        rolled.messages.push(...ended.messages);
    }

    const { participant, expired } = countDownAtTurnEnd(p);

    // a custom condition may carry exhaustion that nothing derived when it was applied
    const derived = restackConditions(participant);

    return {
        participant: derived.battleData.charmReturn
            ? restoreCharm(derived)
            : derived,
        expired,
        messages: rolled.messages,
        saveResults: rolled.results ?? [],
        rollUses: rolled.uses ?? [],
    };
}

export function endTurnCleanup(
    p: BattleParticipant,
    rules: Ruleset,
    hookEnv?: SaveEndsContext
): BattleParticipant {
    return economyOf(rules).expire(
        finishTurnEffects(p, undefined, hookEnv).participant
    );
}
