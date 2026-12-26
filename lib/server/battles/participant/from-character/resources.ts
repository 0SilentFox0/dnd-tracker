import { ammoOf, extractCharacterAttacks } from './attacks';

import { CharacterType, CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { loadHeroBuild } from '@/lib/server/battles/participant/hero-build';
import { loadRace } from '@/lib/server/battles/participant/load-race';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { ArtifactSetRowLike } from '@/lib/utils/abilities/build/collect';
import { collectCharacterAbilities } from '@/lib/utils/abilities/build/collect';
import { immunityAbilities } from '@/lib/utils/abilities/build/immunities';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { scaleAbilities } from '@/lib/utils/abilities/build/scales';
import {
    type DmIds,
    isDmOwner,
} from '@/lib/utils/battle/participant/control/control-ownership';
import {
    type EquippedArtifactRow,
    loadConsumableEntries,
    loadEquippedArtifactRows,
    toEquippedArtifacts,
} from '@/lib/utils/battle/participant/sources/extract-artifacts';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { getCharacterImmunities } from '@/lib/utils/characters/character-race-effects';
import { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
import { sheetActiveEffects } from '@/lib/utils/characters/sheet-effects/to-active';
import { type Ruleset } from '@/lib/utils/rules';
import { currencyValueOf, ruleSystemOf } from '@/lib/utils/rules/systems';
import { composition } from '@/lib/utils/rules/systems/catalog';
import type { HeroBuild } from '@/lib/utils/rules/systems/types';
import { buildIngredientStock } from '@/lib/utils/spells/ingredients/stock';
import type { BattleParticipant } from '@/types/battle';
import type { SetProgress } from '@/types/characters/sheet';

const uniqueById = <T extends { id: string }>(rows: T[]): T[] => [
    ...new Map(rows.map((r) => [r.id, r])).values(),
];

export type BuildPreloaded = {
    artifactRows?: EquippedArtifactRow[];
    rules?: Ruleset;
    /** null = already known that the hero has none */
    build?: HeroBuild | null;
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

    const race = await loadRace(
        character.race,
        character.campaignId,
        context ? (context.racesByName[character.race] ?? null) : undefined
    );

    const build =
        preloaded?.build !== undefined
            ? preloaded.build
            : ((await loadHeroBuild({ character, race, rules, context }))
                  ?.build ?? null);

    const attacks = extractCharacterAttacks({
        character,
        artifactRows,
        artifactsById,
        classMode: !!build?.classes.length,
        rules,
    });

    return {
        skills,
        artifactRows,
        artifactsById,
        consumables,
        equippedArtifacts,
        completed,
        build,
        attacks,
        race,
    };
}

export type BuildRefs = Awaited<ReturnType<typeof loadCharacterBuildRefs>>;

export function resolveCharacterAbilities(
    character: CharacterFromPrisma,
    refs: BuildRefs,
    choiceGroups: NonNullable<
        Parameters<typeof collectCharacterAbilities>[0]['choiceGroups']
    >,
    rules: Ruleset
) {
    const { skills, artifactRows, consumables, completed, race } = refs;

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
                choiceGroups,
            },
            composition(rules.system)
        ),
        ...immunityAbilities(getCharacterImmunities(character), {
            type: 'character',
            id: character.id,
        }),
        ...mechanicAbilities(rules, 'heroes'),
        ...scaleAbilities(rules, 'heroes'),
    ];
}

export function ingredientStockOf(
    character: CharacterFromPrisma,
    rules: Ruleset,
    dmUserIds: DmIds
) {
    // a DM's own player hero pays like the others
    const ofDm = isDmOwner(
        character.controlledBy || CONTROLLED_BY_DM,
        character.type === CharacterType.NPC_HERO ? dmUserIds : null
    );

    return rules.spellIngredients.enabled && !ofDm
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
    itemPools: BattleParticipant['battleData']['pools'];
    gameMinutes?: number;
    dmUserIds?: DmIds;
}): BattleParticipant['battleData'] {
    const {
        character,
        refs,
        rules,
        choiceGroups,
        schoolMastery,
        itemPools,
        gameMinutes,
        dmUserIds = null,
    } = a;

    const { equippedArtifacts, completed, build } = refs;

    const ingredientStock = ingredientStockOf(character, rules, dmUserIds);

    const pools = { ...build?.pools, ...itemPools };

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
