import { loadHeroRoles } from './hero-roles';

import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { readOwnNotes } from '@/lib/server/characters/private-notes';
import { loadStoryChapters } from '@/lib/server/scenario/player-story';
import { loadBookSpellsByIds } from '@/lib/server/spells/book-spells-by-ids';
import { abilitySummary } from '@/lib/utils/abilities/summary';
import { loadEquippedArtifactRows } from '@/lib/utils/battle/participant/sources/extract-artifacts';
import { withVeiledLayer } from '@/lib/utils/battle/view/redaction/scales';
import { getCharacterImmunities } from '@/lib/utils/characters/character-race-effects';
import { buildCharacterSheet } from '@/lib/utils/characters/sheet';
import { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
import {
    attunedRefs,
    attunementRequired,
    pruneAttuned,
    resolveItemRow,
} from '@/lib/utils/items/resolve';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';
import type { CharacterSheet, SheetArtifact } from '@/types/characters/sheet';
import type { BookSpell } from '@/types/content/spells';
import type { TextRef } from '@/types/text';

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

async function magicInput(
    marked: boolean,
    spells: BookSpell[],
    casts: boolean
) {
    if (!marked) return undefined;

    const t = await getTranslator(await getRequestLocale());

    return {
        spells,
        casts,
        translate: (ref: TextRef) => translateIssue(t, ref),
    };
}

function sheetChoices({ build, context }: SheetBuild, rules: Ruleset) {
    const { heroBuild } = ruleSystemOf(rules);

    if (!heroBuild || !build?.selections) return undefined;

    return {
        selections: build.selections,
        ...heroBuild.pendingChoices(build.owners, {
            featsById: context.featsById ?? {},
        }),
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

    const { build, context, race, freePoints, participant } = loaded;

    const known = participant.spellcasting.knownSpells ?? [];

    // the summary lists no spells, but it names the ones a reserve is kept for
    const marked = !!participant.spellcasting.layer;

    const [ownNotes, spells, rows, chapters] = await Promise.all([
        readOwnNotes(
            character.controlledBy,
            viewer.isOwner ? [character.id] : []
        ),
        summary && !marked
            ? []
            : loadBookSpellsByIds(character.campaignId, known),
        summary
            ? []
            : loadEquippedArtifactRows(character, context.artifactsById ?? {}, {
                  rules: campaign.rules,
              }),
        summary ? [] : loadStoryChapters(character.id, character.campaignId),
    ]);

    const itemsOn = campaign.rules.items.enabled && !summary;

    const attuned = attunedRefs(character.inventory);

    const raw = context.artifactsById ?? {};

    const artifacts = summary ? [] : sheetArtifacts(rows, raw, itemsOn, attuned);

    const personal = character.personalSkillId
        ? context.skillsById?.[character.personalSkillId]
        : undefined;

    const classes = build?.classes.length ? [...build.classes] : undefined;

    const choices = sheetChoices(loaded, campaign.rules);

    const roles = await loadHeroRoles(campaign.rules, character.campaignId, [
        character,
    ]);

    const magic = await magicInput(marked, spells, !summary);

    return buildCharacterSheet({
        participant: viewer.isDM
            ? participant
            : withVeiledLayer(participant, campaign.rules),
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
        character: {
            ...character,
            notes: ownNotes.get(character.id) ?? null,
        },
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
        spells: summary ? [] : spells,
        ...(magic && { magic }),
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
        ...(freePoints !== undefined && {
            progression: {
                freePoints,
                level: character.level,
                seenLevel: character.seenLevel,
            },
        }),
    });
}
