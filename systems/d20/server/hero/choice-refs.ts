import 'server-only';
import {
    getCachedBackgrounds,
    getCachedClasses,
    getCachedFeats,
    prisma,
} from '@/lib/server/systems/kit';
import type { HeroDb } from '@/lib/server/systems/types';
import { readSpellLists } from '@/lib/utils/battle/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { toFeatData } from '@/lib/utils/systems-kit/items';
import { toBackgroundData } from '@/systems/d20/rules/backgrounds/row';
import { readChoiceList } from '@/systems/d20/rules/choices/definitions/read';
import { d20Feats } from '@/systems/d20/rules/choices/rows';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import { toGameClassData } from '@/systems/d20/rules/classes/row';
import type { ChoiceRefs } from '@/systems/d20/types/owners';

/** Every id named in the picks: a superset of the classes and spells they point at */
function pickedIds(value: unknown): string[] {
    if (Array.isArray(value)) return value.flatMap(pickedIds);

    if (!isRecord(value)) return [];

    return Object.entries(value).flatMap(([key, inner]) =>
        typeof inner === 'string'
            ? key === 'id' || key === 'classId'
                ? [inner]
                : []
            : pickedIds(inner)
    );
}

export async function loadChoiceRefs(
    campaignId: string,
    raceName: string,
    opts: {
        classMode: boolean;
        backgroundIds?: (string | null | undefined)[];
        /** What the hero has and asks for; without it the whole library is read, as a complete draft is measured against it */
        picked?: unknown[];
        db?: HeroDb;
    }
): Promise<ChoiceRefs> {
    const db = opts.db ?? prisma;

    const where = { campaignId };

    const ids = opts.picked && [...new Set(pickedIds(opts.picked))];

    const named = { campaignId, id: ids && { in: ids } };

    const raceRow = raceName
        ? await db.race.findFirst({
              where: { campaignId, name: raceName },
              select: { id: true, name: true, choices: true },
          })
        : null;

    const raceChoices = raceRow ? readChoiceList(raceRow.choices) : [];

    const needFeats =
        opts.classMode || raceChoices.some((c) => c.kind === 'feat');

    const [classes, feats, spells, backgrounds] = await Promise.all([
        opts.classMode
            ? opts.db
                ? db.gameClass.findMany({ where: named })
                : getCachedClasses(campaignId, ids)
            : [],
        needFeats
            ? opts.db
                ? db.feat.findMany({ where })
                : getCachedFeats(campaignId)
            : [],
        ids?.length === 0
            ? []
            : db.spell.findMany({
                  where: named,
                  select: { id: true, name: true, level: true, lists: true },
              }),
        opts.classMode && opts.backgroundIds?.some(Boolean)
            ? opts.db
                ? db.background.findMany({ where })
                : getCachedBackgrounds(campaignId)
            : [],
    ]);

    return {
        backgroundsById: Object.fromEntries(
            backgrounds.map(toBackgroundData).map((b) => [b.id, b])
        ),
        race: raceRow
            ? { id: raceRow.id, name: raceRow.name, choices: raceChoices }
            : null,
        classesById: classesById(classes.map(toGameClassData)),
        featsById: Object.fromEntries(
            d20Feats(feats.map(toFeatData)).map((f) => [f.id, f])
        ),
        spellsById: Object.fromEntries(
            spells.map((s) => [
                s.id,
                {
                    id: s.id,
                    name: s.name,
                    level: s.level,
                    lists: readSpellLists(s.lists),
                },
            ])
        ),
    };
}
