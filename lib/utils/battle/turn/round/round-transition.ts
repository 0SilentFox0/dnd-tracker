import { textRef } from '@/lib/i18n/translate/text-ref';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { pruneExpiredMapEffects } from '@/lib/utils/battle/fog/sensors';
import type { LoopEnv, LoopState } from '@/lib/utils/battle/turn/loop-state';
import { processStartOfRound } from '@/lib/utils/battle/turn/round/round-start';
import { systemEntry } from '@/lib/utils/battle/turn/system-entry';

export function roundTransition(
    st: LoopState,
    env: LoopEnv,
    previousRound: number
): void {
    const { rng } = env;

    const roundEnd = runAbilities(
        st.order,
        { type: 'roundEnd' },
        { round: previousRound, rng, map: st.map, rules: env.rules }
    );

    st.order = roundEnd.participants;

    if (roundEnd.messages.length > 0) {
        st.log.push(
            systemEntry(
                st,
                env,
                previousRound,
                [
                    textRef('battleLog.triggers.roundEnd', {
                        round: previousRound,
                    }),
                    ...roundEnd.messages,
                ],
                'triggers-round-end'
            )
        );
    }

    st.clearedPendingSummons = true;

    if (st.map) st.map = pruneExpiredMapEffects(st.map, st.round) ?? st.map;

    const roundResult = processStartOfRound(
        st.order,
        st.round,
        env.pendingSummons,
        rng,
        st.map,
        env.rules
    );

    st.order = roundResult.updatedInitiativeOrder;
    st.log.push(
        ...roundResult.hookMessages.map((text) =>
            systemEntry(st, env, st.round, text, 'round-hook')
        )
    );

    st.index = 0;

    if (roundResult.triggerMessages.length > 0) {
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                [
                    textRef('battleLog.triggers.roundStart', {
                        round: st.round,
                    }),
                    ...roundResult.triggerMessages,
                ],
                'triggers-round'
            )
        );
    }

    if (roundResult.joinTests.lines.length > 0)
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                roundResult.joinTests.lines,
                'join-tests-round',
                roundResult.joinTests.targets
            )
        );
}
