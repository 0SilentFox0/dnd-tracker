import type { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';

import type { DraftData } from './draft-schema';

import { loadChoiceRefs } from '@/lib/server/characters/choices/load-refs';
import {
    characterClassMode,
    type ChoiceFields,
    resolveCharacterChoices,
} from '@/lib/server/characters/choices/resolve-choices';
import { errorResponse } from '@/lib/utils/api/api-response';
import { backgroundFields } from '@/lib/utils/backgrounds/selection';
import {
    classSkillChoice,
    pickedSkillIssues,
    withClassSkills,
} from '@/lib/utils/characters/choices/class-skills';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ChoicesState } from '@/types/choices';
import type { CharacterClassEntry } from '@/types/classes';

export async function draftChoiceFields(input: {
    campaignId: string;
    rules: Ruleset;
    data: DraftData;
    classes: CharacterClassEntry[];
    stored?: { skills: unknown; classes: unknown };
}): Promise<
    | { ok: true; fields: ChoiceFields & { skills?: Prisma.InputJsonValue } }
    | { ok: false; response: NextResponse }
> {
    const { campaignId, rules, data, stored } = input;

    const choices = data.choices ?? {};

    const classChoices = choices.classChoices;

    const after: ChoicesState = {
        ...backgroundFields(choices),
        raceChoices: choices.raceChoices ?? {},
        feats: (choices.feats ?? []).filter((f) => f.source === 'origin'),
        classes: input.classes.map((e, i) =>
            i === 0 && classChoices ? { ...e, choices: classChoices } : e
        ),
    };

    const classMode = characterClassMode(rules, after.classes);

    const refs = await loadChoiceRefs(campaignId, data.race, {
        classMode,
        backgroundIds: [after.backgroundId],
    });

    const [issue] = classMode
        ? pickedSkillIssues(classSkillChoice(after, refs), data.classSkills)
        : [];

    if (issue)
        return {
            ok: false,
            response: errorResponse(issue.message, 422, [issue], issue.params),
        };

    const oldClass = choicesStateOf({ classes: stored?.classes }).classes[0];

    const skills = withClassSkills(
        stored?.skills,
        oldClass && refs.classesById[oldClass.classId],
        (classMode && data.classSkills) || []
    );

    // a draft's scores come fresh from point buy, so the delta is counted from an empty state
    const resolved = await resolveCharacterChoices({
        campaignId,
        rules,
        isDM: false,
        requireComplete: true,
        character: {
            race: data.race,
            level: 1,
            skills,
            strength: data.strength,
            dexterity: data.dexterity,
            constitution: data.constitution,
            intelligence: data.intelligence,
            wisdom: data.wisdom,
            charisma: data.charisma,
        },
        before: { raceChoices: {}, feats: [], classes: [] },
        after,
        refs,
    });

    return resolved.ok && classMode
        ? { ok: true, fields: { ...resolved.fields, skills } }
        : resolved;
}
