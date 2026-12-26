import type { CreationPicks, PlanDraftResult } from './plan';
import type { CreationRolls } from './roll';

import type { SpeciesProfile } from '@/systems/wfrp/rules/public';
import type { QuizDef, QuizStep } from '@/types/characters/quiz';

export type WfrpQuizStepId =
    | 'species'
    | 'career'
    | 'stats'
    | 'skills'
    | 'talents'
    | 'story'
    | 'identity';

export type WfrpQuestionId =
    | 'name'
    | 'player'
    | 'species'
    | 'career'
    | 'stats'
    | 'careerBonus'
    | 'speciesSkills'
    | 'careerSkills'
    | 'speciesTalents'
    | 'randomTalents'
    | 'careerTalent'
    | 'story';

export interface WfrpQuizValues {
    filled: Record<WfrpQuestionId, boolean>;
}

const OPTIONAL = new Set<WfrpQuestionId>(['story']);

const step = (
    id: WfrpQuizStepId,
    ...questions: WfrpQuestionId[]
): QuizStep<WfrpQuizValues> => ({
    id,
    questions: questions.map((q) => ({
        id: q,
        kind: 'board',
        required: !OPTIONAL.has(q),
        isFilled: (v) => v.filled[q],
    })),
});

export function buildWfrpQuiz({
    canon,
    needsPlayer,
    identityOnly,
}: {
    canon: boolean;
    needsPlayer: boolean;
    identityOnly: boolean;
}): QuizDef<WfrpQuizValues> {
    if (identityOnly) return { steps: [step('identity', 'name')] };

    return {
        steps: [
            needsPlayer
                ? step('species', 'name', 'player', 'species')
                : step('species', 'name', 'species'),
            step('career', 'career'),
            canon
                ? step('stats', 'stats', 'careerBonus')
                : step('stats', 'stats'),
            ...(canon ? [step('skills', 'speciesSkills', 'careerSkills')] : []),
            canon
                ? step(
                      'talents',
                      'speciesTalents',
                      'randomTalents',
                      'careerTalent'
                  )
                : step('talents', 'randomTalents'),
            step('story', 'story'),
        ],
    };
}

const QUESTION_OF_CODE = new Map<string, WfrpQuestionId>([
    ['PROFILE_NOT_READY', 'species'],
    ['STATS_DISTRIBUTION', 'careerBonus'],
    ['CAREER_SKILLS', 'careerSkills'],
    ['SKILL_CAP', 'careerSkills'],
    ['SPECIES_SKILLS', 'speciesSkills'],
    ['SPECIES_TALENTS', 'speciesTalents'],
    ['TALENT_CAREER', 'careerTalent'],
    ['FEAT_UNKNOWN', 'randomTalents'],
]);

const QUESTION_OF_PREFIX: [string, WfrpQuestionId][] = [
    ['CAREER_', 'career'],
    ['STATS_', 'stats'],
    ['POINTS_', 'stats'],
    ['TALENT_', 'randomTalents'],
];

export const questionOfError = (code: string): WfrpQuestionId | undefined =>
    QUESTION_OF_CODE.get(code) ??
    QUESTION_OF_PREFIX.find(([prefix]) => code.startsWith(prefix))?.[1];

export function stepOfError(
    def: QuizDef<WfrpQuizValues>,
    code: string
): WfrpQuizStepId | undefined {
    const question = questionOfError(code);

    return def.steps.find((s) => s.questions.some((q) => q.id === question))
        ?.id as WfrpQuizStepId | undefined;
}

export const careerPickValid = (
    mode: CreationPicks['career']['mode'],
    careerId: string,
    rolls: CreationRolls['careerRolls']
) =>
    mode === 'rolled'
        ? careerId === rolls[0]?.careerId
        : mode === 'choice'
          ? rolls.some((r) => r.careerId === careerId)
          : true;

export interface WfrpFilledInput {
    name: string;
    ownerId: string;
    profile?: SpeciesProfile;
    picks: CreationPicks;
    careerRolls: CreationRolls['careerRolls'];
    /** `keys` are empty until a career is known */
    careerBonus?: {
        keys: readonly string[];
        values: Partial<Record<string, number>>;
        cap: number;
    };
    talentCount: number;
    preview?: PlanDraftResult;
    story: boolean;
}

/** The planner accepts unspent points, but nobody could add them to a finished hero */
const bonusSpent = ({
    keys,
    values,
    cap,
}: NonNullable<WfrpFilledInput['careerBonus']>) =>
    !keys.length ||
    Object.values(values).reduce<number>((a, b) => a + (b ?? 0), 0) === cap;

/** The planner returns early on these, so a later question without an error is not an answered one */
const PLAN_STOPPERS = ['PROFILE_NOT_READY', 'CAREER_UNKNOWN'];

export function wfrpFilled({
    name,
    ownerId,
    profile,
    picks,
    careerRolls,
    careerBonus,
    talentCount,
    preview,
    story,
}: WfrpFilledInput): Record<WfrpQuestionId, boolean> {
    const { career, stats, talents, canon = {} } = picks;

    const errors = preview && !preview.ok ? preview.errors : [];

    const clear = (question: WfrpQuestionId) =>
        !errors.some((code) => questionOfError(code) === question);

    const planned =
        !!preview && !errors.some((code) => PLAN_STOPPERS.includes(code));

    return {
        name: name.trim().length > 0,
        player: ownerId.length > 0,
        species: !!profile && clear('species'),
        career:
            career.careerId.length > 0 &&
            careerPickValid(career.mode, career.careerId, careerRolls) &&
            clear('career'),
        stats:
            (stats.mode === 'free' || stats.rolls.length > 0) && clear('stats'),
        careerBonus:
            (!careerBonus || bonusSpent(careerBonus)) && clear('careerBonus'),
        speciesSkills:
            (canon.speciesSkills?.length ?? 0) ===
            (profile?.skillPicks?.count ?? 0),
        careerSkills: planned && clear('careerSkills'),
        speciesTalents: (profile?.talentChoices ?? []).every(
            (_, i) => !!canon.speciesTalents?.[i]
        ),
        randomTalents: talents.length === talentCount,
        careerTalent: planned && clear('careerTalent'),
        story,
    };
}
