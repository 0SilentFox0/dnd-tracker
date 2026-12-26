import {
    abilityPicksOf,
    abilityScoreDelta,
    applyDelta,
    capIssues,
} from './ability';
import { lineageName } from './picks';
import {
    countFeats,
    forEachChoiceOwner,
    grantedSkills,
    skillFlags,
    visitPicks,
} from './walk';

import type { AbilityKey } from '@/lib/constants/abilities';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { hasPicks } from '@/lib/utils/systems-kit/hero';
import { pendingIssues } from '@/systems/d20/rules/choices/pending';
import {
    choiceIssue,
    type PickContext,
    validatePicks,
} from '@/systems/d20/rules/choices/validate';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { ChoiceErrorCode, ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { Choice } from '@/systems/d20/types/choices';
import type { ChoiceRefs } from '@/systems/d20/types/owners';
import type { Picks } from '@/types/characters/picks';

export interface PlanInput {
    before: ChoicesState;
    after: ChoicesState;
    refs: ChoiceRefs;
    classMode: boolean;
    isDM: boolean;
    level: number;
    scores: Record<AbilityKey, number>;
    skills: unknown;
    requireComplete?: boolean;
}

export type PlanResult =
    | {
          ok: true;
          state: ChoicesState;
          subrace: string | null | undefined;
          scores: Partial<Record<AbilityKey, number>>;
      }
    | {
          ok: false;
          status: 403 | 422;
          code: ChoiceErrorCode;
          message: string;
          params?: ChoiceIssue['params'];
          issues: ChoiceIssue[];
      };

const failWith = (status: 403 | 422, issues: ChoiceIssue[]): PlanResult => ({
    ok: false,
    status,
    code: issues[0].code,
    message: issues[0].message,
    params: issues[0].params,
    issues,
});

const same = (a: unknown, b: unknown) => jsonEqual(a ?? [], b ?? []);

function lockedIssues(
    defs: readonly Choice[],
    before: Picks,
    after: Picks,
    level: number,
    path: string
): ChoiceIssue[] {
    return defs
        .filter((c) => c.level > level && !same(before[c.id], after[c.id]))
        .map((c) => choiceIssue(`${path}.${c.id}`, 'CHOICE_LOCKED', c.label));
}

type BaseContext = Omit<PickContext, 'owner' | 'level'>;

function backgroundIssues(
    { before, after, refs, level }: PlanInput,
    background: BackgroundData,
    base: BaseContext
): ChoiceIssue[] {
    const stored =
        before.backgroundId === after.backgroundId
            ? before.backgroundChoices
            : undefined;

    const picks = after.backgroundChoices ?? {};

    const issues = [
        ...lockedIssues(
            background.choices,
            stored ?? {},
            picks,
            level,
            'backgroundChoices'
        ),
        ...validatePicks(
            background.choices,
            picks,
            { ...base, owner: 'background', level },
            'backgroundChoices'
        ),
    ];

    if (!background.originFeatId) return issues;

    const feat = refs.featsById[background.originFeatId];

    if (!feat || feat.type !== 'origin')
        return [...issues, choiceIssue('backgroundFeatPicks', 'FEAT_TYPE')];

    const repeated =
        !feat.repeatable && (base.featCounts.get(feat.id) ?? 0) > 1;

    return [
        ...issues,
        ...(repeated
            ? [
                  choiceIssue(
                      'backgroundFeatPicks',
                      'FEAT_NOT_REPEATABLE',
                      feat.name
                  ),
              ]
            : []),
        ...validatePicks(
            feat.choices,
            after.backgroundFeatPicks ?? {},
            { ...base, owner: 'feat', level },
            'backgroundFeatPicks'
        ),
    ];
}

/** A lineage never picked erases no subrace written by hand; one removed takes its name along. */
function subraceOf(race: ChoiceRefs['race'], before: Picks, after: Picks) {
    const named = lineageName(race, after);

    return named === null && !lineageName(race, before) ? undefined : named;
}

export function planChoices(input: PlanInput): PlanResult {
    const { before, after, refs, classMode, level } = input;

    if (
        !classMode &&
        (after.feats.length > 0 ||
            after.classes.some((e) => hasPicks(e.choices)))
    )
        return failWith(422, [choiceIssue('feats', 'CHOICES_NEED_CLASSES')]);

    const background = after.backgroundId
        ? refs.backgroundsById?.[after.backgroundId]
        : null;

    if (after.backgroundId && (!classMode || !background))
        return failWith(422, [
            choiceIssue(
                'backgroundId',
                !classMode ? 'CHOICES_NEED_CLASSES' : 'CHOICE_UNKNOWN'
            ),
        ]);

    if (background && after.feats.some((f) => f.source === 'origin'))
        return failWith(422, [
            {
                path: 'feats',
                code: 'ORIGIN_FEAT_ONLY_ONE',
                message: API_ERRORS.ORIGIN_FEAT_FROM_BACKGROUND,
            },
        ]);

    const dmFeats = (s: ChoicesState) =>
        s.feats.filter((f) => f.source === 'dm');

    if (!input.isDM && !same(dmFeats(before), dmFeats(after)))
        return failWith(403, [choiceIssue('feats', 'DM_FEAT_ONLY_DM')]);

    if (after.feats.filter((f) => f.source === 'origin').length > 1)
        return failWith(422, [choiceIssue('feats', 'ORIGIN_FEAT_ONLY_ONE')]);

    const opts = { level, classMode };

    const visits = visitPicks(after, refs, opts);

    const featCounts = countFeats(visits, after, classMode, refs);

    const base: BaseContext = {
        totalLevel: level,
        featsById: refs.featsById,
        spellsById: refs.spellsById,
        proficient: new Set([
            ...grantedSkills(after, refs, visits),
            ...skillFlags(input.skills),
        ]),
        scores: input.scores,
        featCounts,
    };

    const raceDefs = refs.race?.choices ?? [];

    const issues: ChoiceIssue[] = [
        ...lockedIssues(
            raceDefs,
            before.raceChoices,
            after.raceChoices,
            level,
            'raceChoices'
        ),
        ...validatePicks(
            raceDefs,
            after.raceChoices,
            { ...base, owner: 'race', level },
            'raceChoices'
        ),
    ];

    if (background) issues.push(...backgroundIssues(input, background, base));

    forEachChoiceOwner(
        { raceChoices: {}, classes: after.classes, feats: [] },
        { ...refs, race: null },
        ({
            owner,
            defs,
            picks,
            level: classLevel,
            columns,
            maxSlotLevel,
            path,
        }) => {
            if (owner.kind !== 'class') return;

            const stored =
                before.classes.find((e) => e.classId === owner.entry.classId)
                    ?.choices ?? {};

            issues.push(
                ...lockedIssues(defs, stored, picks, classLevel, path),
                ...validatePicks(
                    defs,
                    picks,
                    {
                        ...base,
                        owner: 'class',
                        level: classLevel,
                        columns,
                        maxSlotLevel,
                    },
                    path
                )
            );
        },
        opts
    );

    after.feats.forEach((f, i) => {
        const feat = refs.featsById[f.id];

        const path = `feats.${i}`;

        if (!feat)
            return void issues.push(choiceIssue(path, 'CHOICE_UNKNOWN', f.id));

        if (f.source === 'origin' && feat.type !== 'origin')
            issues.push(choiceIssue(path, 'FEAT_TYPE', feat.name));

        if (!feat.repeatable && (featCounts.get(f.id) ?? 0) > 1)
            issues.push(choiceIssue(path, 'FEAT_NOT_REPEATABLE', feat.name));

        issues.push(
            ...validatePicks(
                feat.choices,
                f.picks ?? {},
                { ...base, owner: 'feat', level },
                path
            )
        );
    });

    const afterPicks = abilityPicksOf(visits);

    const beforePicks = abilityPicksOf(visitPicks(before, refs, opts));

    const delta = abilityScoreDelta(beforePicks, afterPicks);

    issues.push(...capIssues(input.scores, delta, afterPicks, beforePicks));

    if (issues.length === 0 && input.requireComplete)
        issues.push(
            ...pendingIssues(visits, {
                ...refs,
                hero: { totalLevel: level, scores: input.scores },
                takenFeatIds: new Set(featCounts.keys()),
            })
        );

    if (issues.length > 0) return failWith(422, issues);

    return {
        ok: true,
        state: after,
        subrace: subraceOf(refs.race, before.raceChoices, after.raceChoices),
        scores: applyDelta(input.scores, delta),
    };
}
