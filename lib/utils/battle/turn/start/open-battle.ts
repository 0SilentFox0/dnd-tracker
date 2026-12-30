import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { modeEnter } from '@/lib/utils/battle/modes/server';
import {
    calculateInitiative,
    sortByInitiative,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** Join and round-start triggers, initiative and the first actor's turn-start mechanics, without log entries */
export function openBattle(
    field: BattleParticipant[],
    ctx: { rng: Rng; map: BattleMapConfig | null; rules: Ruleset }
): {
    order: BattleParticipant[];
    opening: LogLine[];
    joinTests: ReturnType<typeof runJoinTriggers>['joinTests'];
    firstTurn: LogLine[];
} {
    const run = { round: 1, ...ctx };

    // a creature that sleeps under its map mode does not trigger at start
    const joined = runJoinTriggers(
        field.map((p) => modeEnter(ctx.map, p)),
        run
    );

    const begun = runAbilities(
        joined.participants,
        { type: 'roundStart' },
        run
    );

    const rolled = begun.participants.map((p) => ({
        ...p,
        abilities: {
            ...p.abilities,
            initiative: calculateInitiative(p, begun.participants, {
                rules: ctx.rules,
            }),
        },
    }));

    const first = fireFirstTurnMechanics(
        sortByInitiative(rolled, ctx.rules),
        run
    );

    return {
        order: first.participants,
        opening: [...joined.messages, ...begun.messages],
        joinTests: joined.joinTests,
        firstTurn: first.messages,
    };
}
