import {
    type RolledQuestionId,
    STORY_QUESTIONS,
} from './types';

import { randInt, type Rng } from '@/lib/utils/common/rng';

const ROWS = 10;

export const STORY_TABLES = Object.fromEntries(
    STORY_QUESTIONS.map((q) => [
        q,
        Array.from({ length: ROWS }, (_, i) => `tables.${q}.${i + 1}`),
    ])
) as Record<RolledQuestionId, string[]>;

/** The message key of a random row of the question's table */
export const rollStory = (q: RolledQuestionId, rng: Rng): string =>
    STORY_TABLES[q][randInt(rng, ROWS)];
