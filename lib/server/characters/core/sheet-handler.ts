import { loadHeroRoles } from './hero-roles';

import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { loadStoryChapters } from '@/lib/server/scenario/player-story';
import { loadBookSpellsByIds } from '@/lib/server/spells/book-spells-by-ids';
import { abilitySummary } from '@/lib/utils/abilities/summary';
import { loadEquippedArtifactRows } from '@/lib/utils/battle/participant/extract-artifacts';
import { getCharacterImmunities } from '@/lib/utils/characters/character-race-effects';
import {
    backgroundOpenCount,
    pendingCount,
} from '@/lib/utils/characters/choices/pending';
import { walkOwners } from '@/lib/utils/characters/choices/owners';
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

function sheetChoices({ build, context }: SheetBuild) {
    if (!build?.selections) return undefined;

    const refs = { featsById: context.featsById ?? {} };

    const visits = walkOwners(build.owners, refs);

    return {
        selections: build.selections,
        pending: pendingCount(visits, refs),
        backgroundOpen: backgroundOpenCount(visits, refs),
    };
}

export async function buildSheetFor(
    character: SheetCharacter,
    viewer: CharacterSheet['viewer'],
    campaign: { maxLevel: number; rules: Ruleset; allowPlayerEdit?: boolean },
    options: { view?: SheetView } = {}
): Promise<CharacterSheet> {
    const summary = options.view === 'summary';

    const loaded = await buildCharacterParticipant(character, campaign);

    const { build, context, race, tree, progress, participant } = loaded;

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

    const classes = build?.classes.length ? [...build.classes] : undefined;

    const choices = sheetChoices(loaded);

    const roles = await loadHeroRoles(campaign.rules, character.campaignId, [
        character,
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
