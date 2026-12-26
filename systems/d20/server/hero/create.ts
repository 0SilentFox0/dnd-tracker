import 'server-only';
import { ContentError, getCachedBackgrounds } from '@/lib/server/systems/kit';
import type {
    HeroCreateInput,
    SystemHeroServer,
} from '@/lib/server/systems/types';
import { toInputJson } from '@/lib/utils/common/records/json';
import { backgroundFields, hasPicks } from '@/lib/utils/systems-kit/hero';
import { toBackgroundData } from '@/systems/d20/rules/backgrounds/row';
import {
    classSkillIssues,
    skillIdsInPicks,
} from '@/systems/d20/rules/choices/sources/class-skills';
import { pickedKit } from '@/systems/d20/rules/choices/sources/kit';
import { applyClasses } from '@/systems/d20/server/hero/apply-classes';
import { startingSlots } from '@/systems/d20/server/hero/race-slots';
import { resolveCharacterChoices } from '@/systems/d20/server/hero/resolve-choices';
import { subclassColumn } from '@/systems/d20/server/hero/subclass-column';
import type {
    CharacterClassEntry,
    GameClassData,
} from '@/systems/d20/types/classes';

async function assertClassSkills(
    { campaign, data }: HeroCreateInput,
    entries: CharacterClassEntry[],
    byId: Record<string, GameClassData>
) {
    const cls = entries[0] && byId[entries[0].classId];

    if (!cls) return;

    const background = data.backgroundId
        ? (await getCachedBackgrounds(campaign.id)).find(
              (b) => b.id === data.backgroundId
          )
        : undefined;

    const otherSources = [
        ...(background ? toBackgroundData(background).skillProficiencies : []),
        ...skillIdsInPicks(data.raceChoices),
        ...entries.flatMap((e) => skillIdsInPicks(e.choices)),
    ];

    const issues = classSkillIssues({ skills: data.skills, cls, otherSources });

    if (issues.length > 0)
        throw new ContentError(issues[0].message, 422, issues);
}

async function pickedColumns(
    { campaign, data, isDM, db }: HeroCreateInput,
    entries: CharacterClassEntry[],
    level: number
) {
    const picked =
        !!data.backgroundId ||
        hasPicks(data.raceChoices) ||
        (data.feats?.length ?? 0) > 0 ||
        entries.some((e) => hasPicks(e.choices));

    if (!picked) return {};

    const choices = await resolveCharacterChoices({
        campaignId: campaign.id,
        rules: campaign.rules,
        isDM,
        character: { ...data, level },
        before: { raceChoices: {}, feats: [], classes: [] },
        after: {
            ...backgroundFields(data),
            raceChoices: data.raceChoices ?? {},
            feats: data.feats ?? [],
            classes: entries,
        },
        db,
    });

    if (!choices.ok) throw choices.error;

    return choices.fields;
}

export const createHero: SystemHeroServer['onCreate'] = async (input) => {
    const { campaign, data } = input;

    const entries = data.classes ?? [];

    const applied = await applyClasses({
        campaignId: campaign.id,
        rules: campaign.rules,
        maxLevel: campaign.maxLevel,
        entries,
        spellcastingAbility: data.spellcastingAbility ?? null,
    });

    if (!applied.ok)
        throw new ContentError(
            applied.error,
            applied.status,
            undefined,
            applied.params
        );

    const classesById = applied.classesById ?? {};

    await assertClassSkills(input, entries, classesById);

    const fromClasses = applied.data;

    const picks = await pickedColumns(
        input,
        entries,
        fromClasses?.level ?? data.level
    );

    return {
        columns: {
            classes: toInputJson(entries),
            spellcastingAbility:
                fromClasses?.spellcastingAbility ?? data.spellcastingAbility,
            ...(fromClasses
                ? {
                      level: fromClasses.level,
                      class: fromClasses.class,
                      ...subclassColumn(
                          fromClasses.subclass,
                          [],
                          entries,
                          data.subclass
                      ),
                      spellSlots: toInputJson(fromClasses.spellSlots),
                  }
                : {
                      spellSlots: toInputJson(
                          await startingSlots(campaign.id, data)
                      ),
                  }),
            ...picks,
        },
        kit: pickedKit(entries, classesById),
    };
};
