import { randomUUID } from 'crypto';
import type { z } from 'zod';

import { createArtifactSetSchema, patchArtifactSetSchema } from './schema';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import {
    assertCampaignEffects,
    ContentError,
    defineResource,
    storedEffectOwners,
} from '@/lib/server/systems/kit';
import { persistIcon } from '@/lib/server/systems/kit/content';
import { readAbilities, withAbilityIssues } from '@/lib/utils/battle/kit';
import { artifactSetEditView } from '@/systems/artifactsets/rules/set-form';
import {
    buildArtifactSetPatchInput,
    deleteArtifactSetAndClearArtifacts,
    findArtifactSetInCampaign,
    insertArtifactSet,
    listArtifactSets,
    reloadArtifactSetDetail,
    updateArtifactSetRow,
} from '@/systems/artifactsets/server/content/queries';
import {
    SyncArtifactSetError,
    syncArtifactSetMembers,
} from '@/systems/artifactsets/server/content/sync-members';

type SetRow = NonNullable<
    Awaited<ReturnType<typeof findArtifactSetInCampaign>>
>;

async function syncMembers(
    campaignId: string,
    setId: string,
    artifactIds: string[]
) {
    try {
        await syncArtifactSetMembers(campaignId, setId, artifactIds);
    } catch (error) {
        if (error instanceof SyncArtifactSetError)
            throw new ContentError(error.message, 400);

        throw error;
    }
}

export const artifactSetsResource = defineResource<
    SetRow,
    z.infer<typeof createArtifactSetSchema>,
    z.infer<typeof patchArtifactSetSchema>
>({
    kind: 'artifact-sets',
    listFields: [],
    idParam: 'setId',
    label: 'Artifact sets',
    description:
        'Sets: artifact composition, set bonus (text and abilities), icon.',
    path: '/artifact-sets',
    http: { collection: ['GET', 'POST'], item: ['GET', 'PATCH', 'DELETE'] },
    schemas: {
        create: createArtifactSetSchema,
        update: patchArtifactSetSchema,
    },
    errors: [422],
    maxBodyBytes: BODY_LIMITS.inlineImage,
    access: { list: 'dm', item: 'dm' },
    invalidates: [],
    notFound: API_ERRORS.NOT_FOUND,
    list: (actor) => listArtifactSets(actor.campaignId),
    find: (actor, id) => findArtifactSetInCampaign(actor.campaignId, id),
    toItem: (row) => withAbilityIssues('artifactSet', row),
    editView: (row) =>
        artifactSetEditView({
            name: row.name,
            description: row.description,
            icon: row.icon,
            setBonus: (row.setBonus ?? {}) as Record<string, string>,
            abilities: readAbilities('artifactSet', row).abilities,
            artifactIds: row.artifacts.map((a) => a.id),
        }),
    prepareCreate: async (actor, data) =>
        data.icon === undefined
            ? data
            : {
                  ...data,
                  icon: await persistIcon(
                      actor.campaignId,
                      data.icon,
                      randomUUID()
                  ),
              },
    prepareUpdate: async (actor, existing, data) =>
        data.icon === undefined || data.icon === existing.icon
            ? data
            : {
                  ...data,
                  icon: await persistIcon(
                      actor.campaignId,
                      data.icon,
                      `${existing.id}-${randomUUID()}`
                  ),
              },
    async create(actor, data) {
        await assertCampaignEffects(actor, data.abilities);

        const icon =
            data.icon !== undefined
                ? await persistIcon(actor.campaignId, data.icon, randomUUID())
                : undefined;

        const created = await insertArtifactSet(actor.campaignId, {
            name: data.name,
            description: data.description ?? null,
            setBonus: data.setBonus,
            icon,
            abilities: data.abilities,
        });

        if (data.artifactIds?.length)
            await syncMembers(actor.campaignId, created.id, data.artifactIds);

        return reloadArtifactSetDetail(actor.campaignId, created.id);
    },
    async update(actor, existing, data) {
        await assertCampaignEffects(
            actor,
            data.abilities,
            storedEffectOwners(existing.abilities)
        );

        const patch =
            data.icon !== undefined && data.icon !== existing.icon
                ? {
                      ...data,
                      icon: await persistIcon(
                          actor.campaignId,
                          data.icon,
                          `${existing.id}-${randomUUID()}`
                      ),
                  }
                : data;

        const updateData = buildArtifactSetPatchInput(patch);

        if (Object.keys(updateData).length > 0)
            await updateArtifactSetRow(existing.id, updateData);

        if (data.artifactIds !== undefined)
            await syncMembers(actor.campaignId, existing.id, data.artifactIds);

        return reloadArtifactSetDetail(actor.campaignId, existing.id);
    },
    remove: (actor, existing) =>
        deleteArtifactSetAndClearArtifacts(actor.campaignId, existing.id),
});
