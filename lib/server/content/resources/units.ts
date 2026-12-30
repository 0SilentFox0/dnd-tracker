import type { Unit as UnitRow } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import { getCachedUnits } from '@/lib/cache/reference-data';
import { ReferenceKind } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { createUnitSchema, updateUnitSchema } from '@/lib/schemas';
import {
    addedIds,
    assertCampaignRefs,
} from '@/lib/server/campaigns/campaign-refs';
import { assertCampaignLimits } from '@/lib/server/content/campaign-limits';
import { defineResource } from '@/lib/server/content/define-resource';
import { detachRefs } from '@/lib/server/content/detach-refs';
import { ContentError, toJsonInput } from '@/lib/server/content/errors';
import { assertValuesWithinLimits, unitLimitValues } from '@/lib/server/content/system-limits';
import {
    assertAbilitiesFit,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
import {
    newUnitCharacteristics,
    ownUnitCharacteristics,
} from '@/lib/server/content/unit-characteristics';
import {
    abilitiesJson,
    abilitySpellIds,
    withAbilityIssues,
} from '@/lib/utils/abilities/read';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { splitColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import { withForeignCharacteristics } from '@/lib/utils/rules/systems/columns/foreign-characteristics';
import {
    STORED_COLUMN,
    storedColumnWrite,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { toUnit } from '@/lib/utils/units/to-unit';
import { unitCreateData } from '@/lib/utils/units/unit-create-data';
import { unitCompact, unitKnowsSpell } from '@/lib/utils/units/view/compact';
import { unitListRow } from '@/lib/utils/units/view/list-row';

async function loadCampaignSystem(
    campaignId: string
): Promise<{ system: RuleSystemDefinition; rules: Ruleset }> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { rules: true },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const rules = parseRules(campaign.rules);

    return { system: ruleSystemOf(rules), rules };
}

export const unitsResource = defineResource<
    UnitRow,
    z.infer<typeof createUnitSchema>,
    z.infer<typeof updateUnitSchema>
>({
    kind: 'units',
    listFields: ['raceId', 'level', 'maxHp', 'armorClass'],
    idParam: 'unitId',
    label: 'Units',
    description:
        'Campaign NPC units and monsters: stats, attacks, abilities, known spells.',
    path: '/units',
    schemas: { create: createUnitSchema, update: updateUnitSchema },
    access: { list: 'member', item: 'member' },
    invalidates: [ReferenceKind.UNITS],
    notFound: API_ERRORS.NOT_FOUND,
    list: async (actor, query) => {
        const units = await getCachedUnits(actor.campaignId);

        const spellId = query.get('knowsSpell');

        if (spellId)
            return units
                .filter((u) => unitKnowsSpell(u, spellId))
                .map(({ id, name, avatar }) => ({ id, name, avatar }));

        if (query.has('rows')) return units.map(unitListRow);

        return query.has('compact') ? units.map(unitCompact) : units;
    },
    find: (actor, id) =>
        prisma.unit.findFirst({ where: { id, campaignId: actor.campaignId } }),
    toItem: (row) => withAbilityIssues('unit', row, toUnit(row)),
    checkLimits: (actor, value, stored) =>
        assertCampaignLimits(
            actor,
            unitLimitValues(value),
            stored ? unitLimitValues(stored) : []
        ),
    async create(actor, data) {
        await assertCampaignRefs(actor.campaignId, {
            race: data.raceId,
            spell: [
                ...(data.knownSpells ?? []),
                ...(data.spellcasting?.spells ?? []).map((s) => s.spellId),
                ...abilitySpellIds(data.abilities),
            ],
        });

        const loaded = await loadCampaignSystem(actor.campaignId);

        assertAbilitiesFit(loaded.rules.system, data.abilities);
        assertValuesWithinLimits(loaded.rules.system, unitLimitValues(data));

        const unit = await prisma.unit.create({
            data: unitCreateData(
                actor.campaignId,
                {
                    ...data,
                    characteristics: newUnitCharacteristics(
                        loaded.rules,
                        data.characteristics
                    ),
                },
                loaded
            ),
        });

        return unit;
    },
    async update(actor, existing, data) {
        await assertCampaignRefs(actor.campaignId, {
            race: data.raceId,
            spell: [
                ...(addedIds(data.knownSpells, existing.knownSpells) ?? []),
                ...(data.spellcasting?.spells ?? []).map((s) => s.spellId),
                ...abilitySpellIds(data.abilities),
            ],
        });

        const loaded = await loadCampaignSystem(actor.campaignId);

        assertAbilitiesFit(
            loaded.rules.system,
            data.abilities,
            storedEffectOwners(existing.abilities)
        );
        assertValuesWithinLimits(
            loaded.rules.system,
            unitLimitValues(data),
            unitLimitValues(existing)
        );

        const current = await prisma.unit.findUnique({
            where: { id: existing.id, campaignId: actor.campaignId },
            select: { characteristics: true },
        });

        const characteristics = withForeignCharacteristics(loaded.system, {
            own:
                splitColumnView(data, loaded.system, current?.characteristics)
                    .characteristics ??
                ownUnitCharacteristics(loaded.rules, data.characteristics),
            given: data.characteristics,
            stored: current?.characteristics,
        });

        const moraleData =
            data.morale === undefined
                ? undefined
                : storedColumnWrite(
                      loaded.rules,
                      {
                          characteristics:
                              characteristics ?? current?.characteristics,
                      },
                      STORED_COLUMN.morale,
                      data.morale
                  );

        const unit = await prisma.unit.update({
            where: { id: existing.id },
            data: {
                name: data.name,
                raceId: data.raceId,
                level: data.level,
                strength: data.strength,
                dexterity: data.dexterity,
                constitution: data.constitution,
                intelligence: data.intelligence,
                wisdom: data.wisdom,
                charisma: data.charisma,
                armorClass: data.armorClass,
                initiative: data.initiative,
                speed: data.speed,
                gridSize: data.gridSize,
                maxHp: data.maxHp,
                proficiencyBonus: data.proficiencyBonus,
                attacks: toJsonInput(data.attacks),
                abilities:
                    data.abilities !== undefined
                        ? abilitiesJson(data.abilities)
                        : undefined,
                immunities: toJsonInput(data.immunities),
                knownSpells: toJsonInput(data.knownSpells),
                minTargets: data.minTargets,
                maxTargets: data.maxTargets,
                avatar: data.avatar,
                cr: data.cr,
                xp: data.xp,
                multiattack: data.multiattack,
                legendaryActions: data.legendaryActions,
                legendaryResistances: data.legendaryResistances,
                saveProficiencies: toJsonInput(data.saveProficiencies),
                statblock: toJsonInput(data.statblock),
                spellcasting: toJsonInput(data.spellcasting),
                characteristics: toJsonInput(
                    moraleData?.characteristics ?? characteristics
                ),
            },
        });

        return unit;
    },
    async remove(actor, existing) {
        await detachRefs(prisma, actor.campaignId, 'unit', [existing.id]);
        await prisma.unit.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
        await prisma.unitProfile.deleteMany({
            where: { campaignId: actor.campaignId, unitId: existing.id },
        });
    },
    removeAll: async (actor) => {
        await detachRefs(prisma, actor.campaignId, 'unit', 'all');
        await prisma.unitProfile.deleteMany({
            where: { campaignId: actor.campaignId },
        });

        return (
            await prisma.unit.deleteMany({
                where: { campaignId: actor.campaignId },
            })
        ).count;
    },
});
