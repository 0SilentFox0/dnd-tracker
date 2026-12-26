import { BattleStatus } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import type { BattleSceneState, LoadedBattle } from '@/lib/utils/battle/store';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import type { BattleScene, ClientBattleDelta } from '@/types/api';

const isPrepared = (scene: Pick<BattleSceneState, 'status'>) =>
    scene.status === BattleStatus.PREPARED;

/** The player's cache holds a stub on one side of this transition, so a delta cannot carry it over */
export const crossesPrepared = (
    before: Pick<BattleSceneState, 'status'>,
    after: Pick<BattleSceneState, 'status'>
): boolean => isPrepared(before) !== isPrepared(after);

/** All a player may know about a prepared battle; built by listing fields, so a new one never leaks */
export function preparedSceneForPlayer(
    scene: BattleSceneState,
    meta: Pick<LoadedBattle['meta'], 'name' | 'rules'>
): BattleScene {
    return {
        id: scene.id,
        campaignId: scene.campaignId,
        name: meta.name,
        status: scene.status,
        version: scene.version,
        participants: [],
        initiativeOrder: [],
        battleLog: [],
        currentRound: 1,
        currentTurnIndex: 0,
        // the page picks the system UI by the campaign rules
        rules: stripPlayerHiddenRules(meta.rules),
        createdAt: new Date(0).toISOString(),
        isDM: false,
        userRole: CampaignRole.PLAYER,
    };
}

/** Keeps the player's version in step without a refetch per DM edit */
export function preparedDeltaForPlayer(
    delta: ClientBattleDelta
): ClientBattleDelta {
    return {
        battleId: delta.battleId,
        version: delta.version,
        scene: {
            status: BattleStatus.PREPARED,
            round: 1,
            turnIndex: 0,
            pendingChoice: null,
        },
        upserted: [],
        removed: [],
        log: [],
    };
}
