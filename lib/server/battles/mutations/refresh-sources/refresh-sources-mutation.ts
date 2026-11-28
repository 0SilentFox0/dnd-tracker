import { z } from 'zod';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import {
    type CharacterRow,
    defaultSourceLoaders,
    type SourceLoaders,
    type UnitRow,
} from '@/lib/server/battles/mutations/source-loaders';
import { buildCampaignContextForStart } from '@/lib/server/battles/mutations/start/start-build-context';
import { refreshFromSource } from '@/lib/utils/battle/participant/refresh-from-source';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { dmEvent } from '@/lib/utils/battle/store';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import type { BattleParticipant } from '@/types/battle';

export const refreshSourcesSchema = z.object({});

export interface RefreshSourcesDeps extends SourceLoaders {
    buildContext(
        campaignId: string,
        characters: CharacterRow[]
    ): Promise<CampaignSpellContext | undefined>;
}

export const defaultRefreshDeps: RefreshSourcesDeps = {
    ...defaultSourceLoaders,
    buildContext: async (campaignId, characters) =>
        (
            await buildCampaignContextForStart(
                campaignId,
                characters as never,
                []
            )
        ).campaignContext,
};

const isRealParticipant = (p: BattleParticipant) =>
    !p.basicInfo.isExtraTurnSlot && !p.battleData.summonedBy;

export function createRefreshSourcesMutation(
    deps: RefreshSourcesDeps = defaultRefreshDeps
) {
    return async (ctx: BattleMutationContext): Promise<MutationResult> => {
        const { campaignId, id: battleId } = ctx.scene;

        const rows = new Map<string, Promise<CharacterRow | UnitRow | null>>();

        const load = (type: string, id: string) => {
            const key = `${type}:${id}`;

            const cached = rows.get(key);

            if (cached) return cached;

            const loading =
                type === ParticipantSourceType.CHARACTER
                    ? deps.loadCharacter(id)
                    : deps.loadUnit(id, campaignId);

            rows.set(key, loading);

            return loading;
        };

        const races = new Map<string, ReturnType<SourceLoaders['loadRace']>>();

        const raceOf = (raceId: string | null) => {
            const key = raceId ?? '';

            const cached = races.get(key);

            if (cached) return cached;

            const loading = deps.loadRace(raceId, campaignId);

            races.set(key, loading);

            return loading;
        };

        const characterIds = new Set(
            [...ctx.participants, ...ctx.pending]
                .filter(
                    (p) =>
                        isRealParticipant(p) &&
                        p.basicInfo.sourceType ===
                            ParticipantSourceType.CHARACTER
                )
                .map((p) => p.basicInfo.sourceId)
        );

        const loaded = await Promise.all(
            [...characterIds].map((id) =>
                load(ParticipantSourceType.CHARACTER, id)
            )
        );

        const characters = loaded.filter(
            (r): r is CharacterRow => !!r && r.campaignId === campaignId
        );

        const campaignContext =
            characters.length > 0
                ? await deps.buildContext(campaignId, characters)
                : undefined;

        let refreshed = 0;

        const refresh = async (
            live: BattleParticipant
        ): Promise<BattleParticipant> => {
            const { sourceType, sourceId, side, instanceNumber } =
                live.basicInfo;

            if (!isRealParticipant(live)) return live;

            if (
                sourceType !== ParticipantSourceType.CHARACTER &&
                sourceType !== ParticipantSourceType.UNIT
            )
                return live;

            const row = await load(sourceType, sourceId);

            if (!row || row.campaignId !== campaignId) return live;

            const fresh =
                sourceType === ParticipantSourceType.CHARACTER
                    ? await deps.fromCharacter(
                          row as CharacterRow,
                          battleId,
                          side,
                          instanceNumber,
                          campaignContext,
                          { rules: ctx.meta.rules }
                      )
                    : await deps.fromUnit(
                          row as UnitRow,
                          battleId,
                          side,
                          instanceNumber ?? 1,
                          {
                              [(row as UnitRow).raceId ?? '']: await raceOf(
                                  (row as UnitRow).raceId
                              ),
                          },
                          ctx.meta.rules
                      );

            refreshed++;

            return refreshFromSource(live, fresh);
        };

        const participants = await Promise.all(ctx.participants.map(refresh));

        const pending = await Promise.all(ctx.pending.map(refresh));

        return {
            participants,
            pending,
            events: [
                dmEvent(
                    ctx.scene.round,
                    textRef('battleLog.dm.refreshed', { count: refreshed })
                ),
            ],
        };
    };
}
