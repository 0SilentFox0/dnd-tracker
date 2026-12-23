import type { WfrpDraftFormState } from '../types';

import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '@/systems/wfrp/rules/characteristics/keys';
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
