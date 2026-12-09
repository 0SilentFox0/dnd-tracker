import { ammoOf, extractCharacterAttacks } from './attacks';

import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { CharacterClassesSchema } from '@/lib/schemas/classes';
import { loadRace } from '@/lib/server/battles/participant/load-race';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { ArtifactSetRowLike } from '@/lib/utils/abilities/build/collect';
import { collectCharacterAbilities } from '@/lib/utils/abilities/build/collect';
import { immunityAbilities } from '@/lib/utils/abilities/build/immunities';
import { classPools } from '@/lib/utils/abilities/class-columns';
import {
    type EquippedArtifactRow,
    loadConsumableEntries,
    loadEquippedArtifactRows,
    toEquippedArtifacts,
} from '@/lib/utils/battle/participant/extract-artifacts';
import { loadClassesById } from '@/lib/utils/battle/participant/load-classes';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { getCharacterImmunities } from '@/lib/utils/characters/character-race-effects';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
import { sheetActiveEffects } from '@/lib/utils/characters/sheet-effects/to-active';
import { type Ruleset } from '@/lib/utils/rules';
import { currencyValueOf, ruleSystemOf } from '@/lib/utils/rules/systems';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { resolveClassEntries } from '@/lib/utils/spells/class-slots';
import { buildIngredientStock } from '@/lib/utils/spells/ingredients/stock';
import type { BattleParticipant } from '@/types/battle';
import type { SetProgress } from '@/types/characters';
import type { ResolvedClassEntry } from '@/types/classes';

async function resolveCharacterClassEntries(
    character: CharacterFromPrisma,
    rules: Ruleset,
    context?: CampaignSpellContext
): Promise<ResolvedClassEntry[]> {
    const parsed = classesEnabled(rules)
        ? CharacterClassesSchema.safeParse(character.classes)
        : null;

    const entries = parsed?.success ? parsed.data : [];

    return entries.length > 0
        ? resolveClassEntries(
              entries,
              await loadClassesById(character.campaignId, context)
          )
        : [];
}

const uniqueById = <T extends { id: string }>(rows: T[]): T[] => [
    ...new Map(rows.map((r) => [r.id, r])).values(),
];

export type BuildPreloaded = {
    artifactRows?: EquippedArtifactRow[];
    rules?: Ruleset;
    classEntries?: ResolvedClassEntry[];
};

export async function loadCharacterBuildRefs(
    character: CharacterFromPrisma,
    rules: Ruleset,
    context: CampaignSpellContext | undefined,
    preloaded: BuildPreloaded | undefined
) {
    const skills = (
        await Promise.all(
            (systemServerOf(rules).participant?.skillEntries ?? []).map(
                (load) => load({ character, context })
            )
        )
    ).flat();

    const artifactRows =
        preloaded?.artifactRows ??
        loadEquippedArtifactRows(character, context?.artifactsById ?? {}, {
            rules,
        });

    const artifactsById =
        context?.artifactsById ??
        Object.fromEntries(artifactRows.map(({ row }) => [row.id, row]));

    const consumables = loadConsumableEntries(character, artifactsById, rules);

    const equippedArtifacts = toEquippedArtifacts(artifactRows);

    const loaders = systemServerOf(rules).participant?.characterRefs ?? [];

    const loaded = await Promise.all(
        loaders.map((load) =>
            load({
                equipped: equippedArtifacts,
                campaignId: character.campaignId,
                context,
            })
        )
    );

    const completed = loaded.reduce((acc, r) => r.completed ?? acc, {
        sets: [] as ArtifactSetRowLike[],
        progress: [] as SetProgress[],
    });

    const resolvedEntries =
        preloaded?.classEntries ??
        (await resolveCharacterClassEntries(character, rules, context));

    const resolvedClasses = resolvedEntries.some((e) => e.class)
        ? resolvedEntries
        : null;

    const attacks = extractCharacterAttacks({
        character,
        artifactRows,
        artifactsById,
        classMode: !!resolvedClasses,
        rules,
    });

    const race = await loadRace(
        character.race,
        character.campaignId,
        context ? (context.racesByName[character.race] ?? null) : undefined
    );

    return {
        skills,
        artifactRows,
        artifactsById,
        consumables,
        equippedArtifacts,
        completed,
        resolvedClasses,
        attacks,
        race,
    };
}

export type BuildRefs = Awaited<ReturnType<typeof loadCharacterBuildRefs>>;

export type ResolvedClasses = BuildRefs['resolvedClasses'];

export function resolveCharacterAbilities(
    character: CharacterFromPrisma,
    refs: BuildRefs,
    choiceGroups: NonNullable<
        Parameters<typeof collectCharacterAbilities>[0]['choiceGroups']
    >,
    rules: Ruleset
) {
    const {
        skills,
        artifactRows,
        consumables,
        completed,
        resolvedClasses,
        race,
    } = refs;

    return [
        ...collectCharacterAbilities(
            {
                skills,
                race,
                artifacts: uniqueById(
                    artifactRows.map(({ row, slot }) => ({ ...row, slot }))
                ),
                completedSets: completed.sets,
                consumables: consumables.map(({ itemId, row }) => ({
                    itemId,
                    row,
                })),
                ...(resolvedClasses && { classes: resolvedClasses }),
                ...(choiceGroups.length > 0 && { choiceGroups }),
            },
            composition(rules.system)
        ),
        ...immunityAbilities(getCharacterImmunities(character), {
            type: 'character',
            id: character.id,
        }),
    ];
}

export function ingredientStockOf(
    character: CharacterFromPrisma,
    rules: Ruleset
) {
    return rules.spellIngredients.enabled &&
        character.controlledBy &&
        character.controlledBy !== CONTROLLED_BY_DM
        ? buildIngredientStock(character.inventory, {
              withPurse: rules.spellIngredients.autoPay,
              value: currencyValueOf(rules),
          })
        : undefined;
}

export function battleDataOf(a: {
    character: CharacterFromPrisma;
    refs: BuildRefs;
    rules: Ruleset;
    choiceGroups: Parameters<typeof resolveCharacterAbilities>[2];
    schoolMastery: BattleParticipant['battleData']['schoolMastery'];
    grantPools: BattleParticipant['battleData']['pools'];
    gameMinutes?: number;
}): BattleParticipant['battleData'] {
    const {
        character,
        refs,
        rules,
        choiceGroups,
        schoolMastery,
        grantPools,
        gameMinutes,
    } = a;

    const { equippedArtifacts, completed, resolvedClasses } = refs;

    const ingredientStock = ingredientStockOf(character, rules);

    const pools = {
        ...(resolvedClasses ? classPools(resolvedClasses) : {}),
        ...grantPools,
    };

    const resolvedAbilities = resolveCharacterAbilities(
        character,
        refs,
        choiceGroups,
        rules
    );

    const attacks =
        ruleSystemOf(rules).combat.tuneAttacks?.(
            refs.attacks,
            resolvedAbilities
        ) ?? refs.attacks;

    return {
        attacks,
        activeEffects:
            gameMinutes === undefined
                ? []
                : sheetActiveEffects(
                      readSheetEffects(character.sheetEffects, gameMinutes),
                      gameMinutes,
                      1
                  ),
        equippedArtifacts,
        artifactSets: completed.progress,
        resolvedAbilities,
        schoolMastery,
        abilityUsage: {},
        ...(Object.keys(pools).length > 0 && { pools }),
        ...(ingredientStock && { ingredientStock }),
        ...ammoOf(attacks),
        pendingExtraActions: 0,
    };
}
