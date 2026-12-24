import { campaignPost, systemPath } from '@/lib/api/systems-kit';
import type {
    CorruptionGrantBody,
    CorruptionGrantResult,
    CorruptionUndoBody,
    CorruptionUndoResult,
} from '@/systems/wfrpcorruption/rules/api-types';

export const postCorruptionGrant = (
    campaignId: string,
    characterId: string,
    body: CorruptionGrantBody
) =>
    campaignPost<CorruptionGrantResult>(
        campaignId,
        systemPath.character(characterId, 'corruption'),
        body
    );

export const postCorruptionUndo = (
    campaignId: string,
    characterId: string,
    body: CorruptionUndoBody
) =>
    campaignPost<CorruptionUndoResult>(
        campaignId,
        systemPath.character(characterId, 'corruption.undo'),
        body
    );
