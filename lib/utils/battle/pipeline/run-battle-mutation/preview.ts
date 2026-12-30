import { toBattleResponse } from '../battle-response';
import { redactionCtxOf } from '../redaction-ctx';
import { guardTurnOrder } from '../turn-order-guard';
import type {
    MutationResult,
    PipelineDeps,
    RunBattleMutationOptions,
} from './types';

import { BattleStatus } from '@/lib/constants/battle';
import {
    withPlacement,
    withVictory,
} from '@/lib/utils/battle/pipeline/post-mutation';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';
import {
    hiddenNamesOf,
    scrubKnowledge,
} from '@/lib/utils/battle/view/redaction/hidden-names';
import {
    alwaysSeesEnemyStats,
    redactLogForPlayers,
} from '@/lib/utils/battle/view/redaction/visibility';

export type PreviewOptions = Pick<
    RunBattleMutationOptions<unknown>,
    'includeRecentEvents' | 'includeKnowledge'
>;

export type PreviewDeps = Pick<
    PipelineDeps,
    'loadRecentEvents' | 'loadKnowledge'
>;

export async function buildScenePreview(
    userId: string,
    loaded: LoadedBattle,
    result: MutationResult,
    options: PreviewOptions,
    deps: PreviewDeps
) {
    const stubbed =
        !loaded.isDM && loaded.scene.status === BattleStatus.PREPARED;

    const needsKnowledge =
        !stubbed &&
        options.includeKnowledge &&
        !loaded.isDM &&
        !alwaysSeesEnemyStats(loaded.participants, userId);

    const [recent, knowledge] = await Promise.all([
        options.includeRecentEvents && !stubbed
            ? deps.loadRecentEvents(
                  loaded.scene.id,
                  options.includeRecentEvents
              )
            : [],
        needsKnowledge ? deps.loadKnowledge?.(loaded.scene.id) : undefined,
    ]);

    const entries = loaded.isDM
        ? recent
        : redactLogForPlayers(
              recent,
              redactionCtxOf(loaded.meta, loaded.participants, userId)
          ).entries;

    const battle = toBattleResponse(
        loaded,
        loaded.scene,
        result.participants,
        result.pending,
        { mode: 'full', entries },
        { isDM: loaded.isDM, userId }
    );

    return knowledge
        ? {
              ...battle,
              // only a player is given knowledge
              knowledge: scrubKnowledge(
                  knowledge,
                  hiddenNamesOf(loaded.meta.rules),
                  loaded.participants
              ),
          }
        : battle;
}

/** Read path: the normalisations a no-op mutation would get, without a request, rate limit or write. */
export function readScenePreview(
    userId: string,
    loaded: LoadedBattle,
    options: PreviewOptions,
    deps: PreviewDeps
) {
    const unchanged = guardTurnOrder(loaded.scene, loaded.participants, {
        participants: loaded.participants,
        pending: loaded.pending,
        events: [],
    });

    const placed = withPlacement(
        loaded.meta.map,
        {
            status: loaded.scene.status,
            round: loaded.scene.round,
            participants: loaded.participants,
        },
        unchanged,
        false,
        loaded.meta.rules,
        loaded.meta.mapState
    );

    return buildScenePreview(
        userId,
        loaded,
        withVictory(
            loaded.scene,
            placed,
            loaded.meta.rules,
            planHolds(loaded.meta.plan)
        ),
        options,
        deps
    );
}
