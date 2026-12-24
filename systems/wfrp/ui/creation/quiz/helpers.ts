import type { WfrpDraftFormState } from '../types';

import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '@/systems/wfrp/rules/characteristics/constants';
import { STAT_FLOOR } from '@/systems/wfrp/rules/creation';
import type { WfrpQuestionId } from '@/systems/wfrp/rules/creation/quiz';
import { type GameTermsT, skillLabel } from '@/systems/wfrp/ui/skill-label';

/** The question is marked only after "Create" has pointed at it */
export const isInvalid = (form: WfrpDraftFormState, question: WfrpQuestionId) =>
    form.revealed && form.quiz.missing.some((m) => m.questionId === question);

export const skillText = (tg: GameTermsT, key: string) => {
    const [base, spec] = key.split(':');

    return skillLabel(tg, base, spec);
};

/** Career levels store plain strings, so unknown keys are dropped */
export const characteristicsOf = (keys: string[] = []): CharacteristicKey[] =>
    CHARACTERISTIC_KEYS.filter((k) => keys.includes(k));

/** No race in an existing draft: only its person is edited */
export const raceOf = ({ species }: WfrpDraftFormState) =>
    species.data.find((s) => s.race.id === species.selected)?.race;

export const rolledTalentNames = ({ talents, shown }: WfrpDraftFormState) =>
    talents.rolled.map((id, i) =>
        String(shown(`talent${i}`, talents.names(id)))
    );

export const sum = (values: (number | undefined)[]) =>
    values.reduce<number>((a, b) => a + (b ?? 0), 0);

/** The base and what is added to it: species, roll or points, career. Nothing is rolled while `ready` is false */
export function statsOf({ stats, profile, canon, shown }: WfrpDraftFormState) {
    const { mode, points, arranged, rolls } = stats;

    const values =
        mode === 'free' ? points : mode === 'rearranged' ? arranged : rolls;

    return {
        ready: values.length === CHARACTERISTIC_KEYS.length,
        rows: CHARACTERISTIC_KEYS.map((key, i) => {
            const parts = [
                profile?.mods[key] ?? 0,
                Number(shown(`stat${i}`, values[i] ?? 0)),
                canon?.distribution.values[key] ?? 0,
            ];

            return { key, parts, total: STAT_FLOOR + sum(parts) };
        }),
    };
}
