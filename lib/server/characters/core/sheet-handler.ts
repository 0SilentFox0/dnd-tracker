import { loadHeroRoles } from './hero-roles';

import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { CharacterClassesSchema } from '@/lib/schemas/classes';
import { loadBackground } from '@/lib/server/backgrounds/load';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { loadStoryChapters } from '@/lib/server/scenario/player-story';
import { loadBookSpellsByIds } from '@/lib/server/spells/book-spells-by-ids';
import { readChoiceList } from '@/lib/utils/abilities/read';
import { abilitySummary } from '@/lib/utils/abilities/summary';
import { loadEquippedArtifactRows } from '@/lib/utils/battle/participant/extract-artifacts';
import { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
import { getCharacterImmunities } from '@/lib/utils/characters/character-race-effects';
import {
    backgroundOpenCount,
    pendingCount,
} from '@/lib/utils/characters/choices/pending';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import {
    choiceSelections,
    selectionNeedsFeats,
} from '@/lib/utils/characters/choices/selections';
import { visitPicks } from '@/lib/utils/characters/choices/walk';
import { buildCharacterSheet } from '@/lib/utils/characters/sheet';
import { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
import {
    attunedRefs,
    attunementRequired,
    pruneAttuned,
    resolveItemRow,
} from '@/lib/utils/items/resolve';
import type { Ruleset } from '@/lib/utils/rules';
import { withStoredColumns } from '@/lib/utils/rules/systems/column-view';
import {
    normalizeTree,
    readUnlocked,
    skillPoints,
} from '@/lib/utils/skills/progression';
import { resolveClassEntries } from '@/lib/utils/spells/class-slots';
import type { CharacterSheet, SheetArtifact } from '@/types/characters';

export type SheetView = 'full' | 'summary';

export const loadSheetCharacter = async (characterId: string) => {
    const row = await prisma.character.findUnique({
        where: { id: characterId },
        include: {
            inventory: true,
            tokens: { orderBy: { createdAt: 'desc' } },
        },
    });

    return row && withStoredColumns(row);
};

export type SheetCharacter = NonNullable<
    Awaited<ReturnType<typeof loadSheetCharacter>>
>;

function sheetArtifacts(
    rows: Awaited<ReturnType<typeof loadEquippedArtifactRows>>,
    raw: Parameters<typeof attunementRequired>[1],
    itemsOn: boolean,
    attuned: string[]
): SheetArtifact[] {
    return rows.map(({ row, slot, carried }) => ({
        id: row.id,
        name: row.name,
        icon: row.icon,
        slot,
        rarity: row.rarity,
        description: row.description,
        effects: abilitySummary('artifact', row),
        ...(itemsOn &&
            attunementRequired(row.id, raw) && {
                attunement: attuned.includes(row.id)
                    ? ('attuned' as const)
                    : ('required' as const),
            }),
        ...(carried && { carried }),
        ...(row.systemStats != null && { systemStats: row.systemStats }),
    }));
}

type SheetBuild = Awaited<ReturnType<typeof buildCharacterParticipant>>;

async function loadSheetChoices(
    character: SheetCharacter,
    context: SheetBuild['context'],
    race: SheetBuild['race'],
    classes: ReturnType<typeof resolveClassEntries> | undefined
) {
    const state = choicesStateOf(character);

    const raceDefs = race ? readChoiceList(race.choices) : [];

    const classMode = !!classes?.some((e) => e.class);

    const choiceRace =
        race && raceDefs.length > 0
            ? { id: race.id, name: race.name, choices: raceDefs }
            : null;

    const featsById =
        choiceRace || classMode
            ? await loadFeatsById(
                  character.campaignId,
                  selectionNeedsFeats(state, classMode)
              )
            : {};

    const background = classMode
        ? await loadBackground(character.campaignId, state.backgroundId)
        : null;

    const visits =
        choiceRace || classMode
            ? visitPicks(
                  state,
                  {
                      backgroundsById: background
                          ? { [background.id]: background }
                          : {},
                      race: choiceRace,
                      classesById: context.classesById ?? {},
                      featsById,
                  },
                  { level: character.level, classMode }
              )
            : [];

    const choices =
        choiceRace || classMode
            ? {
                  selections: choiceSelections({
                      background,
                      backgroundChoices: state.backgroundChoices,
                      backgroundFeatPicks: state.backgroundFeatPicks,
                      race: choiceRace,
                      raceChoices: state.raceChoices,
                      classes: classMode ? (classes ?? []) : [],
                      feats: classMode ? state.feats : [],
                      featsById,
                      level: character.level,
                  }),
                  pending: pendingCount(visits, { featsById }),
                  backgroundOpen: backgroundOpenCount(visits, { featsById }),
              }
            : undefined;

    return choices;
}

export async function buildSheetFor(
    character: SheetCharacter,
    viewer: CharacterSheet['viewer'],
    campaign: { maxLevel: number; rules: Ruleset; allowPlayerEdit?: boolean },
    options: { view?: SheetView } = {}
): Promise<CharacterSheet> {
    const summary = options.view === 'summary';

    const { context, race, tree, progress, participant } =
        await buildCharacterParticipant(character, campaign);

    const known = participant.spellcasting.knownSpells ?? [];

    const [spells, rows, chapters] = summary
        ? [[], [], []]
        : await Promise.all([
              loadBookSpellsByIds(character.campaignId, known),
              loadEquippedArtifactRows(character, context.artifactsById ?? {}, {
                  rules: campaign.rules,
              }),
              loadStoryChapters(character.id, character.campaignId),
          ]);

    const itemsOn = campaign.rules.items.enabled && !summary;

    const attuned = attunedRefs(character.inventory);

    const raw = context.artifactsById ?? {};

    const artifacts = summary ? [] : sheetArtifacts(rows, raw, itemsOn, attuned);

    const personal = character.personalSkillId
        ? context.skillsById?.[character.personalSkillId]
        : undefined;

    const classEntries = context.classesById
        ? CharacterClassesSchema.safeParse(character.classes)
        : null;

    const classes =
        classEntries?.success && classEntries.data.length > 0
            ? resolveClassEntries(classEntries.data, context.classesById ?? {})
            : undefined;

    const [choices, roles] = await Promise.all([
        loadSheetChoices(character, context, race, classes),
        loadHeroRoles(campaign.rules, character.campaignId, [character]),
    ]);

    const normalized = tree ? normalizeTree(tree) : null;

    return buildCharacterSheet({
        participant,
        viewer,
        maxLevel: campaign.maxLevel,
        rules: campaign.rules,
        classes,
        ...(choices && {
            choices: {
                ...choices,
                canEdit:
                    viewer.isDM ||
                    (viewer.isOwner &&
                        !!campaign.allowPlayerEdit &&
                        character.status !== CharacterStatus.PENDING),
            },
        }),
        chapters,
        character,
        raceIcon: race?.icon ?? null,
        raceColor: race?.color ?? null,
        classIcon: classes?.[0]?.class?.icon ?? null,
        role: roles.get(character.id),
        immunities: getCharacterImmunities(character),
        artifacts,
        attunement: itemsOn
            ? {
                  used: pruneAttuned(attuned, character.inventory ?? {}).filter(
                      (r) => resolveItemRow(r, raw)
                  ).length,
                  limit: campaign.rules.items.attunementLimit,
              }
            : null,
        spells,
        sheetEffects: readSheetEffects(
            character.sheetEffects,
            context.campaign.gameMinutes ?? 0
        ),
        personalSkill: personal
            ? {
                  id: personal.id,
                  name: personal.name,
                  icon: personal.icon,
                  description: personal.description,
              }
            : null,
        progression: {
            freePoints: normalized
                ? skillPoints(
                      normalized,
                      readUnlocked(normalized, progress),
                      character.level
                  ).free
                : 0,
            level: character.level,
            seenLevel: character.seenLevel,
        },
    });
}
