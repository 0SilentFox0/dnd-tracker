import 'server-only';
import { getCachedBackgrounds } from '@/lib/cache/reference-data';
import { applyClasses } from '@/systems/d20/server/hero/apply-classes';
import { resolveCharacterChoices } from '@/systems/d20/server/hero/resolve-choices';
import { startingSlots } from '@/systems/d20/server/hero/race-slots';
import { ContentError } from '@/lib/server/content/errors';
import type {
    HeroCreateInput,
    SystemHeroServer,
} from '@/lib/server/systems/types';
import { toBackgroundData } from '@/lib/utils/backgrounds/row';
import { backgroundFields } from '@/lib/utils/backgrounds/selection';
import {
    classSkillIssues,
    skillIdsInPicks,
} from '@/lib/utils/characters/choices/class-skills';
import { pickedKit } from '@/lib/utils/characters/choices/kit';
import { hasPicks } from '@/lib/utils/characters/choices/read';
import { toInputJson } from '@/lib/utils/common/json';
import type { CharacterClassEntry, GameClassData } from '@/types/classes';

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
            ...(fromClasses
                ? {
                      level: fromClasses.level,
                      class: fromClasses.class,
                      subclass: fromClasses.subclass,
                      spellSlots: toInputJson(fromClasses.spellSlots),
                      ...(fromClasses.spellcastingAbility && {
                          spellcastingAbility: fromClasses.spellcastingAbility,
                      }),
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
