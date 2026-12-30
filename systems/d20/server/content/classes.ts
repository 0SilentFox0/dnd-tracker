import { type GameClass as ClassRow, Prisma } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    addedIds,
    assertCampaignEffects,
    assertCampaignLimits,
    assertCampaignRefs,
    ContentError,
    defineResource,
    getCachedClasses,
    nestedLimitValues,
    prisma,
    ReferenceKind,
} from '@/lib/server/systems/kit';
import { toInputJson } from '@/lib/utils/common/records/json';
import { columnRefIssues } from '@/lib/utils/systems-kit/abilities';
import { choiceSpellIds } from '@/systems/d20/rules/choices/definitions/read';
import { featureChoices } from '@/systems/d20/rules/choices/rows';
import {
    toGameClassData,
    toGameClassEditData,
} from '@/systems/d20/rules/classes/row';
import {
    choiceColumnIssues,
    createClassSchema,
    updateClassSchema,
} from '@/systems/d20/rules/classes/schema';
import { classNameTaken } from '@/systems/d20/server/content/class-name';
import type {
    ClassFeature,
    GameClassData,
    Subclass,
} from '@/systems/d20/types/classes';

type CreateInput = z.infer<typeof createClassSchema>;
type UpdateInput = z.infer<typeof updateClassSchema>;

const spellRefs = (
    features: readonly ClassFeature[],
    subclasses: readonly Subclass[]
) =>
    [...features, ...subclasses.flatMap((s) => s.features)].flatMap(
        (f) => choiceSpellIds(featureChoices(f)) ?? []
    );

const featureAbilities = (
    features: readonly ClassFeature[] = [],
    subclasses: readonly Subclass[] = []
) =>
    [...features, ...subclasses.flatMap((s) => s.features)].flatMap(
        (f) => f.abilities ?? []
    );

async function assertNameFree(
    campaignId: string,
    name: string,
    exceptId?: string
) {
    if (await classNameTaken(campaignId, name, exceptId))
        throw new ContentError(API_ERRORS.CLASS_NAME_TAKEN, 409, undefined, {
            name,
        });
}

function updateData(
    data: UpdateInput,
    { proficiencies: { half }, multiclassProficiencies }: GameClassData
): Prisma.GameClassUncheckedUpdateInput {
    const {
        savingThrows,
        proficiencies,
        skillChoices,
        features,
        subclasses,
        columns,
        ...rest
    } = data;

    return {
        ...rest,
        ...(savingThrows && { savingThrows: toInputJson(savingThrows) }),
        ...(proficiencies && {
            proficiencies: toInputJson({
                ...(half !== undefined && { half }),
                ...(multiclassProficiencies && {
                    multiclass: multiclassProficiencies,
                }),
                ...proficiencies,
            }),
        }),
        ...(skillChoices && { skillChoices: toInputJson(skillChoices) }),
        ...(features && { features: toInputJson(features) }),
        ...(subclasses && { subclasses: toInputJson(subclasses) }),
        ...(columns && { columns: toInputJson(columns) }),
    };
}

export const classesResource = defineResource<
    ClassRow,
    CreateInput,
    UpdateInput
>({
    kind: 'classes',
    listFields: ['color', 'caster', 'hitDie'],
    idParam: 'classId',
    label: 'Classes',
    description:
        '5e classes: hit die, saving throws, caster type, features by level, subclasses, class table (columns: 20 cells; pool — shared pool).',
    path: '/classes',
    schemas: { create: createClassSchema, update: updateClassSchema },
    errors: [409],
    access: { list: 'member', item: 'member' },
    invalidates: [ReferenceKind.CLASSES],
    notFound: API_ERRORS.CLASS_NOT_FOUND,
    list: async (actor) =>
        (await getCachedClasses(actor.campaignId)).map(toGameClassData),
    toItem: toGameClassData,
    editView: toGameClassEditData,
    find: (actor, id) =>
        prisma.gameClass.findFirst({
            where: { id, campaignId: actor.campaignId },
        }),
    checkLimits: (actor, value, stored) =>
        assertCampaignLimits(
            actor,
            nestedLimitValues([value.features, value.subclasses]),
            nestedLimitValues([stored?.features, stored?.subclasses])
        ),
    async create(actor, data) {
        await assertCampaignLimits(
            actor,
            nestedLimitValues([data.features, data.subclasses])
        );
        await assertCampaignEffects(
            actor,
            featureAbilities(data.features, data.subclasses)
        );
        await assertNameFree(actor.campaignId, data.name);
        await assertCampaignRefs(actor.campaignId, {
            spell: spellRefs(data.features, data.subclasses),
        });

        return prisma.gameClass.create({
            data: {
                campaignId: actor.campaignId,
                name: data.name,
                icon: data.icon ?? null,
                color: data.color ?? null,
                hitDie: data.hitDie,
                savingThrows: toInputJson(data.savingThrows),
                proficiencies: toInputJson(data.proficiencies),
                skillChoices: toInputJson(data.skillChoices),
                caster: data.caster,
                spellcastingAbility: data.spellcastingAbility,
                features: toInputJson(data.features),
                subclassLevel: data.subclassLevel,
                subclasses: toInputJson(data.subclasses),
                columns: toInputJson(data.columns),
                ...(data.spellList !== undefined && {
                    spellList: data.spellList,
                }),
            },
        });
    },
    async update(actor, existing, data) {
        const stored = toGameClassData(existing);

        await assertCampaignLimits(
            actor,
            nestedLimitValues([data.features, data.subclasses]),
            nestedLimitValues([stored.features, stored.subclasses])
        );
        await assertCampaignEffects(
            actor,
            featureAbilities(data.features, data.subclasses),
            featureAbilities(stored.features, stored.subclasses)
        );

        if (data.name !== undefined)
            await assertNameFree(actor.campaignId, data.name, existing.id);

        await assertCampaignRefs(actor.campaignId, {
            spell: addedIds(
                spellRefs(
                    data.features ?? stored.features,
                    data.subclasses ?? stored.subclasses
                ),
                spellRefs(stored.features, stored.subclasses)
            ),
        });

        const columns = data.columns ?? stored.columns ?? [];

        const features =
            data.columns === undefined
                ? (data.features ?? [])
                : (data.features ?? stored.features);

        const subclasses =
            data.columns === undefined
                ? (data.subclasses ?? [])
                : (data.subclasses ?? stored.subclasses ?? []);

        const issues = [
            ...features,
            ...subclasses.flatMap((s) => s.features),
        ].flatMap((f) => [
            ...columnRefIssues(f.abilities, columns),
            ...choiceColumnIssues(featureChoices(f), columns),
        ]);

        if (issues.length > 0)
            throw new ContentError(
                API_ERRORS.CLASS_COLUMN_UNKNOWN,
                400,
                issues
            );

        return prisma.gameClass.update({
            where: { id: existing.id },
            data: updateData(data, stored),
        });
    },
    async remove(actor, existing) {
        const used = await prisma.character.count({
            where: {
                campaignId: actor.campaignId,
                classes: { array_contains: [{ classId: existing.id }] },
            },
        });

        if (used > 0) throw new ContentError(API_ERRORS.CLASS_IN_USE, 409);

        await prisma.gameClass.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
});
