import type { ActionPreview, AssistantCaller, TargetRef } from '../../types';
import { checkWorldAction } from './checks';
import { parsedInput, WorldOperation } from './inputs';
import { worldState } from './state';
import { getCampaignId } from './state-common';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { ContentError } from '@/lib/server/content/errors';
import {
    accessCampaign,
    type CampaignAccessResult,
    loadMembership,
} from '@/lib/utils/api/api-auth';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { jsonContent } from '@/lib/utils/common/records/json';

export async function dmAccess(
    caller: AssistantCaller
): Promise<CampaignAccessResult> {
    const campaignId = getCampaignId(caller);

    const found = await loadMembership(campaignId, caller.actor.userId);

    if (!found) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    return {
        userId: caller.actor.userId,
        isDM: true,
        role: found.role ?? CampaignRole.DM,
        campaign: accessCampaign(found.campaign),
    };
}

export async function prepareWorldAction(
    caller: AssistantCaller,
    operation: WorldOperation,
    raw: unknown
): Promise<ActionPreview> {
    const input = parsedInput(operation, raw);

    const current = await worldState(caller, operation, input);

    await checkWorldAction(operation, getCampaignId(caller), input);

    const mapTarget: TargetRef = {
        domain: 'world-map',
        id: String(input.mapId ?? 'new'),
        name: String(
            (current as { name?: string } | null)?.name ?? 'World map'
        ),
    };

    const target: TargetRef = operation.startsWith('markers.')
        ? {
              domain: 'world-marker',
              id: String(input.markerId ?? 'new'),
              name: String(
                  (current as { name?: string } | null)?.name ?? 'World marker'
              ),
          }
        : operation.startsWith('notes.')
          ? {
                domain: 'world-note',
                id: String(input.noteId ?? 'new'),
                name: 'World note',
            }
          : mapTarget;

    return {
        summary: `World map: ${operation}`,
        targets: [target],
        changes: [
            {
                target,
                path: operation,
                before: jsonContent(current ?? null),
                after: jsonContent(input),
            },
        ],
        warnings: ['World changes may affect the shared campaign map.'],
        preconditions: { fingerprint: requestDigest(current) },
        effects: [
            {
                kind: operation.endsWith('delete')
                    ? 'delete'
                    : operation.endsWith('create')
                      ? 'create'
                      : 'update',
                targets: [target],
                description: `World map: ${operation}`,
            },
        ],
    };
}
