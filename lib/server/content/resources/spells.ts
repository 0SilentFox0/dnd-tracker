import { Prisma, type Spell as SpellRow } from '@prisma/client';

import 'server-only';
import { getCachedSpells } from '@/lib/cache/reference-data';
import { ReferenceKind } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { listSpellsQuerySchema } from '@/lib/schemas';
import {
    type CreateSpellInput,
    createSpellSchema,
    type UpdateSpellInput,
    updateSpellSchema,
} from '@/lib/schemas';
import { assertCampaignRefs } from '@/lib/server/campaigns/campaign-refs';
import { assertCampaignLimits } from '@/lib/server/content/campaign-limits';
import { defineResource } from '@/lib/server/content/define-resource';
import { detachRefs } from '@/lib/server/content/detach-refs';
import { parseInput, toJsonInput } from '@/lib/server/content/errors';
import { ContentError } from '@/lib/server/content/errors';
import { spellLimitValues } from '@/lib/server/content/system-limits';
import {
    assertCampaignEffects,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
import { loadBookSpellsByIds } from '@/lib/server/spells/book-spells-by-ids';
import { resolveIngredientsUpdate } from '@/lib/server/spells/ingredients-update';
import { readSpellRows } from '@/lib/server/spells/read-spells';
import { saveKeysOf } from '@/lib/utils/abilities/saves-in-system';
import type { Actor } from '@/lib/utils/api/access/actor';
import { assertManualActivation } from '@/lib/utils/spells/model/execution';
import {
    UTILITY_ONLY_ISSUE,
    utilityOnlyKindsAllowed,
} from '@/lib/utils/spells/model/fields/utility-effects';
import { spellDefinitionColumns } from '@/lib/utils/spells/model/read';

const withGroup = { spellGroup: true } as const;

interface SpellMechanics {
    spellEffects?: readonly { kind: string }[];
    resolution?: object;
    targeting?: object;
}

const effectOwners = ({ spellEffects, resolution, targeting }: SpellMechanics) =>
    spellEffects?.length || saveKeysOf([resolution, targeting]).length
        ? [{ effects: spellEffects ?? [], resolution, targeting }]
        : undefined;

const checkLimits = (
    actor: Actor,
    value: CreateSpellInput | UpdateSpellInput,
    stored: SpellRow | null
) =>
    assertCampaignLimits(
        actor,
        spellLimitValues(value),
        stored ? spellLimitValues(stored) : []
    );

export const spellsResource = defineResource<
    SpellRow,
    CreateSpellInput,
    UpdateSpellInput
>({
    kind: 'spells',
    listFields: ['level', 'groupId', 'cost'],
    idParam: 'spellId',
    label: 'Spells',
    description:
        'Campaign spells: level, school, target, roll, effects, visual effect (fx).',
    path: '/spells',
    schemas: {
        create: createSpellSchema,
        update: updateSpellSchema,
        query: listSpellsQuerySchema,
    },
    access: { list: 'member', item: 'member' },
    invalidates: [ReferenceKind.SPELLS],
    notFound: API_ERRORS.NOT_FOUND,
    async list(actor, query) {
        const { ids, rows } = parseInput(
            listSpellsQuerySchema,
            Object.fromEntries(query),
            API_ERRORS.INVALID_QUERY
        );

        if (ids) return loadBookSpellsByIds(actor.campaignId, ids);

        return rows
            ? readSpellRows(actor.campaignId)
            : getCachedSpells(actor.campaignId);
    },
    find: (actor, id, purpose) =>
        prisma.spell.findFirst({
            where: { id, campaignId: actor.campaignId },
            ...(purpose === 'read' && { include: withGroup }),
        }),
    effectOwnersOf: (value) => effectOwners(value as SpellMechanics),
    checkLimits,
    create: async (actor, data) => {
        await assertCampaignEffects(actor, effectOwners(data));
        await checkLimits(actor, data, null);
        await assertCampaignRefs(actor.campaignId, {
            spellGroup: data.groupId,
        });

        return prisma.spell.create({
            data: {
                campaignId: actor.campaignId,
                name: data.name,
                executionMode: data.executionMode,
                level: data.level,
                groupId: data.groupId || null,
                icon: data.icon || null,
                description: data.description ?? null,
                appearanceDescription: data.appearanceDescription || null,
                fx: data.fx ?? undefined,
                ...(data.lists && { lists: data.lists }),
                ingredients: toJsonInput(data.ingredients),
                componentFlags: data.componentFlags
                    ? toJsonInput(data.componentFlags)
                    : undefined,
                // legacy NOT NULL columns until a later migration; the new model never reads them
                type: 'target',
                damageType: 'damage',
                ...spellDefinitionColumns({
                    dice: data.dice,
                    cost: data.cost,
                    casting: data.casting ?? undefined,
                    targeting: data.targeting,
                    resolution: data.resolution,
                    effects: data.spellEffects,
                    raceModifiers: data.raceModifiers,
                    stackable: data.stackable,
                    maxStacks: data.maxStacks ?? undefined,
                    concentration: data.concentration,
                    ritual: data.ritual,
                    dieSides: data.dieSides ?? undefined,
                    upcastDice: data.upcastDice ?? undefined,
                    upcastTargets: data.upcastTargets ?? undefined,
                    addAbilityMod: data.addAbilityMod ?? undefined,
                    fixedDice: data.fixedDice ?? undefined,
                    damageBonus: data.damageBonus ?? undefined,
                }),
            },
            include: withGroup,
        });
    },
    update: async (actor, existing, data) => {
        try {
            assertManualActivation(existing.executionMode, data);
        } catch {
            throw new ContentError(
                API_ERRORS.ASSISTANT_SPELL_MECHANICS_REQUIRED,
                422
            );
        }

        const stored = existing.spellEffects;

        if (
            !utilityOnlyKindsAllowed({
                executionMode: data.executionMode ?? existing.executionMode,
                effects: (data.spellEffects ?? stored ?? []) as {
                    kind: string;
                }[],
            })
        )
            throw new ContentError(API_ERRORS.INVALID_BODY, 422, [
                UTILITY_ONLY_ISSUE,
            ]);

        await assertCampaignEffects(
            actor,
            effectOwners(data),
            storedEffectOwners([
                {
                    effects: existing.spellEffects ?? [],
                    resolution: existing.resolution,
                    targeting: existing.targeting,
                },
            ])
        );
        await checkLimits(actor, data, existing);
        await assertCampaignRefs(actor.campaignId, {
            spellGroup: data.groupId,
        });

        const ingredients = resolveIngredientsUpdate(existing, data);

        return prisma.spell.update({
            where: { id: existing.id },
            data: {
                name: data.name,
                executionMode: data.executionMode,
                level: data.level,
                groupId: data.groupId,
                icon: data.icon !== undefined ? data.icon || null : undefined,
                description: data.description,
                appearanceDescription: data.appearanceDescription,
                dice: data.dice,
                cost: data.cost,
                casting:
                    data.casting === null
                        ? Prisma.DbNull
                        : (data.casting as Prisma.InputJsonValue | undefined),
                targeting: toJsonInput(data.targeting),
                resolution: toJsonInput(data.resolution),
                spellEffects: toJsonInput(data.spellEffects),
                raceModifiers: toJsonInput(data.raceModifiers),
                stackable: data.stackable,
                maxStacks: data.stackable === false ? null : data.maxStacks,
                concentration: data.concentration,
                ritual: data.ritual,
                dieSides: data.dieSides,
                upcastDice: data.upcastDice,
                upcastTargets: data.upcastTargets,
                addAbilityMod: data.addAbilityMod,
                fixedDice: data.fixedDice,
                damageBonus: data.damageBonus,
                fx: data.fx === null ? Prisma.DbNull : toJsonInput(data.fx),
                lists: data.lists,
                ingredients: toJsonInput(ingredients),
                componentFlags:
                    data.componentFlags === null
                        ? Prisma.DbNull
                        : toJsonInput(data.componentFlags),
            },
            include: withGroup,
        });
    },
    async remove(actor, existing) {
        await detachRefs(prisma, actor.campaignId, 'spell', [existing.id]);
        await prisma.spell.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
        await prisma.spellProfile.deleteMany({
            where: { campaignId: actor.campaignId, spellId: existing.id },
        });
    },
    removeAll: async (actor) => {
        await detachRefs(prisma, actor.campaignId, 'spell', 'all');
        await prisma.spellProfile.deleteMany({
            where: { campaignId: actor.campaignId },
        });

        return (
            await prisma.spell.deleteMany({
                where: { campaignId: actor.campaignId },
            })
        ).count;
    },
});
