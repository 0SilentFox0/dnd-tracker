import { Prisma, type Race as RaceRow } from '@prisma/client';
import type { z } from 'zod';

import '@/lib/server/systems/registry';
import 'server-only';
import { getCachedRaces } from '@/lib/cache/reference-data';
import { ReferenceKind } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { raceColorAt } from '@/lib/constants/content/race-colors';
import { prisma } from '@/lib/db';
import { createRaceSchema, updateRaceSchema } from '@/lib/schemas';
import {
    addedIds,
    assertCampaignRefs,
} from '@/lib/server/campaigns/campaign-refs';
import { assertCampaignLimits } from '@/lib/server/content/campaign-limits';
import { defineResource } from '@/lib/server/content/define-resource';
import { detachRefs } from '@/lib/server/content/detach-refs';
import { ContentError } from '@/lib/server/content/errors';
import { nestedLimitValues } from '@/lib/server/content/system-limits';
import {
    assertCampaignEffects,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
import { raceNameTaken } from '@/lib/server/races/race-name';
import { updateRaceCascade } from '@/lib/server/races/update-race';
import { readAbilities } from '@/lib/utils/abilities/read';
import { abilitiesJson, withAbilityIssues } from '@/lib/utils/abilities/read';
import type { Actor } from '@/lib/utils/api/access/actor';
import { toInputJson } from '@/lib/utils/common/records/json';
import { toRace } from '@/lib/utils/races/to-race';
import { SYSTEM_CONTENT_COLUMNS as columns } from '@/lib/utils/rules/systems/content-columns';

async function assertNameFree(
    campaignId: string,
    name: string,
    exceptId?: string
) {
    if (await raceNameTaken(campaignId, name, exceptId))
        throw new ContentError(API_ERRORS.RACE_NAME_TAKEN, 409, undefined, {
            name,
        });
}

const checkLimits = (
    actor: Actor,
    value: z.infer<typeof createRaceSchema | typeof updateRaceSchema>,
    stored: RaceRow | null
) =>
    assertCampaignLimits(
        actor,
        nestedLimitValues(value.choices),
        nestedLimitValues(stored?.choices)
    );

export const racesResource = defineResource<
    RaceRow,
    z.infer<typeof createRaceSchema>,
    z.infer<typeof updateRaceSchema>
>({
    kind: 'races',
    listFields: ['color'],
    idParam: 'raceId',
    label: 'Races',
    description:
        'Game races: colour, icon, available skills, slot progression, racial abilities.',
    path: '/races',
    schemas: { create: createRaceSchema, update: updateRaceSchema },
    errors: [409],
    access: { list: 'member', item: 'member' },
    invalidates: [ReferenceKind.RACES, ReferenceKind.UNITS],
    notFound: API_ERRORS.RACE_NOT_FOUND,
    list: (actor) => getCachedRaces(actor.campaignId),
    find: (actor, id) =>
        prisma.race.findFirst({ where: { id, campaignId: actor.campaignId } }),
    toItem: (row) => withAbilityIssues('race', row),
    editView: (row) => {
        const { abilities, issues } = readAbilities('race', row);

        return toRace(row, { abilities, abilityIssues: issues });
    },
    checkLimits,
    async create(actor, data) {
        await assertCampaignEffects(actor, data.abilities);
        await checkLimits(actor, data, null);
        await assertNameFree(actor.campaignId, data.name);
        await assertCampaignRefs(actor.campaignId, {
            mainSkill: data.availableSkills,
            skill: data.disabledSkills,
            spell: columns.choiceSpellIds(data.choices),
        });

        const color =
            data.color ??
            raceColorAt(
                await prisma.race.count({
                    where: { campaignId: actor.campaignId },
                })
            );

        return prisma.race.create({
            data: {
                campaignId: actor.campaignId,
                name: data.name,
                icon: data.icon ?? null,
                color,
                availableSkills: data.availableSkills as Prisma.InputJsonValue,
                disabledSkills: data.disabledSkills as Prisma.InputJsonValue,
                passiveAbility: data.passiveAbility
                    ? (data.passiveAbility as Prisma.InputJsonValue)
                    : Prisma.JsonNull,
                spellSlotProgression: data.spellSlotProgression
                    ? (data.spellSlotProgression as Prisma.InputJsonValue)
                    : [],
                ...(data.abilities && {
                    abilities: abilitiesJson(data.abilities),
                }),
                ...(data.choices && {
                    choices: toInputJson(data.choices),
                }),
            },
        });
    },
    async update(actor, existing, data) {
        await assertCampaignEffects(
            actor,
            data.abilities,
            storedEffectOwners(existing.abilities)
        );
        await checkLimits(actor, data, existing);

        if (data.name !== undefined)
            await assertNameFree(actor.campaignId, data.name, existing.id);

        await assertCampaignRefs(actor.campaignId, {
            mainSkill: addedIds(data.availableSkills, existing.availableSkills),
            skill: addedIds(data.disabledSkills, existing.disabledSkills),
            spell: addedIds(
                columns.choiceSpellIds(data.choices),
                columns.choiceSpellIds(columns.choices(existing.choices)) ?? []
            ),
        });

        return updateRaceCascade(actor.campaignId, existing, data);
    },
    async remove(actor, existing) {
        await detachRefs(prisma, actor.campaignId, 'race', [existing.id]);
        await prisma.race.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
});
