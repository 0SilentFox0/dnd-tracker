import { z } from 'zod';

import { ABILITY_KEYS, isAbilityKey } from '@/lib/constants/abilities';
import {
    CHOICE_ID_RE,
    CHOICE_KINDS,
    CHOICE_LIMITS,
    FEAT_TYPES,
} from '@/lib/constants/choices';
import { CLASS_COLUMN_KEY_RE, MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';
import type { Choice, ChoiceOwner } from '@/types/choices';

const choiceId = z.string().regex(CHOICE_ID_RE, 'choices.validation.idFormat');

const description = z.string().max(CHOICE_LIMITS.description).optional();

export const SpellGrantPolicySchema = z.object({
    sharedPool: choiceId.optional(),
    uses: z.union([
        z.number().int().min(1).max(CHOICE_LIMITS.grantUses),
        z.literal('proficiency'),
    ]),
    rest: z.enum(['short', 'long']),
    castLevel: z.number().int().min(0).max(MAX_SPELL_LEVEL).optional(),
    via: z.enum(['grant', 'slotOrGrant']).optional(),
    dcAbility: z.enum(ABILITY_KEYS).optional(),
});

export const SpellListsSchema = z
    .array(z.string().trim().min(1).max(CHOICE_LIMITS.listLength))
    .max(CHOICE_LIMITS.lists);

export const StartingKitSchema = z.object({
    items: z
        .array(
            z.object({
                artifact: z.string().trim().min(1).max(100),
                quantity: z
                    .number()
                    .int()
                    .min(1)
                    .max(CHOICE_LIMITS.kitQuantity),
            })
        )
        .max(CHOICE_LIMITS.kitItems),
    gp: z.number().int().min(0).max(CHOICE_LIMITS.kitGold),
});

export const ChoiceOptionSchema = z.object({
    id: choiceId,
    name: z.string().trim().min(1).max(100),
    description,
    minLevel: z.number().int().min(1).max(MAX_CLASS_LEVEL).optional(),
    requires: z.array(choiceId).max(CHOICE_LIMITS.requires).optional(),
    abilities: AbilitiesSchema.default([]),
    spells: z
        .array(
            z.object({
                level: z.number().int().min(1).max(MAX_CLASS_LEVEL),
                spellId: z.string().trim().min(1).max(100),
                grant: SpellGrantPolicySchema.optional(),
            })
        )
        .max(CHOICE_LIMITS.optionSpells)
        .optional(),
    kit: StartingKitSchema.optional(),
});

const countSchema = z.union([
    z.number().int().min(1).max(CHOICE_LIMITS.count),
    z.object({ scale: z.string().regex(CLASS_COLUMN_KEY_RE).max(40) }),
]);

function kindIssues(c: Choice, ctx: z.RefinementCtx) {
    const need = (ok: boolean, path: (string | number)[], message: string) => {
        if (!ok) ctx.addIssue({ code: 'custom', path, message });
    };

    need(
        c.kind !== 'option' || (c.options?.length ?? 0) > 0,
        ['options'],
        'choices.validation.optionsRequired'
    );
    need(
        c.kind !== 'feat' || (c.featTypes?.length ?? 0) > 0,
        ['featTypes'],
        'choices.validation.featTypesRequired'
    );
    need(
        c.kind !== 'abilityScore' || !!c.points,
        ['points'],
        'choices.validation.pointsRequired'
    );
    need(
        c.kind !== 'spell' || !!c.spells,
        ['spells'],
        'choices.validation.spellsRequired'
    );
    need(
        !c.spells ||
            c.spells.maxLevel === 'slots' ||
            c.spells.maxLevel >= c.spells.minLevel,
        ['spells', 'maxLevel'],
        'choices.validation.levelRange'
    );
    need(
        c.maxPerAbility === undefined || c.kind === 'abilityScore',
        ['maxPerAbility'],
        'choices.validation.maxPerAbilityOnly'
    );
    need(
        !c.atCreation || c.kind === 'option',
        ['atCreation'],
        'choices.validation.atCreationOptionOnly'
    );
    need(
        !c.grant || c.kind === 'spell',
        ['grant'],
        'choices.validation.grantSpellOnly'
    );

    need(
        !c.bindsAbility || c.kind === 'abilityScore' || c.kind === 'option',
        ['bindsAbility'],
        'choices.validation.bindsAbilityKinds'
    );
    need(
        !c.bindsAbility ||
            c.kind !== 'option' ||
            (c.options ?? []).every((o) => isAbilityKey(o.id)),
        ['options'],
        'choices.validation.bindsAbilityOptions'
    );
    need(
        !c.castWithBound || c.kind === 'spell',
        ['castWithBound'],
        'choices.validation.castWithBoundSpellOnly'
    );

    const ids = (c.options ?? []).map((o) => o.id);

    need(
        new Set(ids).size === ids.length,
        ['options'],
        'choices.validation.optionIdsRepeated'
    );

    (c.options ?? []).forEach((o, i) =>
        need(
            (o.requires ?? []).every((r) => r !== o.id && ids.includes(r)),
            ['options', i, 'requires'],
            'choices.validation.unknownRequirement'
        )
    );
}

export const ChoiceSchema = z
    .object({
        id: choiceId,
        label: z.string().trim().min(1).max(100),
        description,
        level: z.number().int().min(1).max(MAX_CLASS_LEVEL).default(1),
        count: countSchema.default(1),
        lineage: z.literal(true).optional(),
        atCreation: z.literal(true).optional(),
        kind: z.enum(CHOICE_KINDS),
        options: z
            .array(ChoiceOptionSchema)
            .max(CHOICE_LIMITS.options)
            .optional(),
        featTypes: z
            .array(z.enum(FEAT_TYPES))
            .min(1)
            .max(FEAT_TYPES.length)
            .optional(),
        skills: z.array(z.enum(SKILL_KEYS)).max(SKILL_KEYS.length).optional(),
        abilities: z
            .array(z.enum(ABILITY_KEYS))
            .min(1)
            .max(ABILITY_KEYS.length)
            .optional(),
        points: z.number().int().min(1).max(CHOICE_LIMITS.points).optional(),
        maxPerAbility: z
            .number()
            .int()
            .min(1)
            .max(CHOICE_LIMITS.points)
            .optional(),
        max: z.number().int().min(1).max(CHOICE_LIMITS.max).optional(),
        spells: z
            .object({
                lists: SpellListsSchema,
                minLevel: z.number().int().min(0).max(MAX_SPELL_LEVEL),
                maxLevel: z.union([
                    z.number().int().min(0).max(MAX_SPELL_LEVEL),
                    z.literal('slots'),
                ]),
            })
            .optional(),
        grant: SpellGrantPolicySchema.optional(),
        bindsAbility: z.literal(true).optional(),
        castWithBound: z.literal(true).optional(),
    })
    .superRefine((c, ctx) => kindIssues(c as Choice, ctx));

function ownerIssues(owner: ChoiceOwner) {
    return (list: Choice[], ctx: z.RefinementCtx) => {
        const ids = list.map((c) => c.id);

        if (new Set(ids).size !== ids.length)
            ctx.addIssue({
                code: 'custom',
                path: [],
                message: 'choices.validation.choiceIdsRepeated',
            });

        if (owner !== 'race' && list.some((c) => c.lineage))
            ctx.addIssue({
                code: 'custom',
                path: [],
                message: 'choices.validation.lineageRaceOnly',
            });

        if (owner !== 'class' && list.some((c) => c.atCreation))
            ctx.addIssue({
                code: 'custom',
                path: [],
                message: 'choices.validation.atCreationClassOnly',
            });

        if (owner === 'race' && list.filter((c) => c.lineage).length > 1)
            ctx.addIssue({
                code: 'custom',
                path: [],
                message: 'choices.validation.singleLineage',
            });

        const binders = list.filter((c) => c.bindsAbility);

        if (binders.length > 1)
            ctx.addIssue({
                code: 'custom',
                path: [],
                message: 'choices.validation.singleBindsAbility',
            });

        list.forEach((c, i) => {
            if (c.castWithBound && binders.length === 0)
                ctx.addIssue({
                    code: 'custom',
                    path: [i, 'castWithBound'],
                    message: 'choices.validation.castWithBoundNeedsBinder',
                });

            if (owner !== 'class' && typeof c.count !== 'number')
                ctx.addIssue({
                    code: 'custom',
                    path: [i, 'count'],
                    message: 'choices.validation.tableCountClassOnly',
                });

            if (owner === 'feat' && c.kind === 'feat')
                ctx.addIssue({
                    code: 'custom',
                    path: [i, 'kind'],
                    message: 'choices.validation.featInFeat',
                });
        });
    };
}

export const choicesSchemaFor = (owner: ChoiceOwner) =>
    z
        .array(ChoiceSchema)
        .max(CHOICE_LIMITS.choices)
        .superRefine(ownerIssues(owner));

export const RaceChoicesSchema = choicesSchemaFor('race');

export const ClassChoicesSchema = choicesSchemaFor('class');

export const FeatChoicesSchema = choicesSchemaFor('feat');

const pickId = z.string().trim().min(1).max(100);

const leafPicks = z.record(
    choiceId,
    z.array(z.object({ id: pickId })).max(CHOICE_LIMITS.picks)
);

export const PicksSchema = z.record(
    choiceId,
    z
        .array(z.object({ id: pickId, picks: leafPicks.optional() }))
        .max(CHOICE_LIMITS.picks)
);

export const CharacterFeatsSchema = z
    .array(
        z.object({
            id: pickId,
            picks: leafPicks.optional(),
            source: z.enum(['origin', 'dm']),
        })
    )
    .max(CHOICE_LIMITS.characterFeats);

export const BackgroundSelectionFields = {
    backgroundId: z.string().trim().min(1).max(100).nullable().optional(),
    backgroundChoices: PicksSchema.optional(),
    backgroundFeatPicks: PicksSchema.optional(),
};

export const ChoicesBodySchema = z
    .object({
        ...BackgroundSelectionFields,
        raceChoices: PicksSchema.optional(),
        feats: CharacterFeatsSchema.optional(),
        classChoices: z
            .record(z.string().min(1).max(100), PicksSchema)
            .optional(),
        classSubclasses: z
            .record(z.string().min(1).max(100), z.string().min(1).max(100))
            .optional(),
    })
    .refine(
        (b) =>
            b.backgroundId !== undefined ||
            b.backgroundChoices !== undefined ||
            b.backgroundFeatPicks !== undefined ||
            b.raceChoices !== undefined ||
            b.feats !== undefined ||
            b.classChoices !== undefined ||
            b.classSubclasses !== undefined,
        { message: 'choices.validation.nothingToSave' }
    );

export const DraftChoicesSchema = z.object({
    ...BackgroundSelectionFields,
    raceChoices: PicksSchema.optional(),
    feats: CharacterFeatsSchema.optional(),
    classChoices: PicksSchema.optional(),
});

export const FeatPrerequisiteSchema = z.object({
    manualText: z.array(z.string().trim().min(1).max(8000)).max(30).optional(),
    level: z.number().int().min(1).max(MAX_CLASS_LEVEL).optional(),
    scores: z
        .object({
            abilities: z
                .array(z.enum(ABILITY_KEYS))
                .min(1)
                .max(ABILITY_KEYS.length),
            min: z.number().int().min(1).max(CHOICE_LIMITS.max),
        })
        .optional(),
    text: z.string().trim().max(200).optional(),
});
