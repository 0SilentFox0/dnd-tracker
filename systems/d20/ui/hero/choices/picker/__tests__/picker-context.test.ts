import { describe, expect, it } from 'vitest';

import { issueFor, pickerBase } from '../picker-context';

import {
    elf,
    empty,
    refs,
    scores,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero';
import type { ChoiceIssue } from '@/systems/d20/types/choices';

describe('pickerBase', () => {
    it('counts every source of a skill, so a pick the background repeats is seen', () => {
        const { skillCounts } = pickerBase(
            {
                ...empty,
                backgroundId: 'bg',
                raceChoices: {
                    'keen-senses': [{ id: 'insight' }],
                },
            },
            {
                ...refs,
                race: elf,
                backgroundsById: {
                    bg: {
                        id: 'bg',
                        skillProficiencies: ['insight', 'religion'],
                        choices: [],
                    },
                },
            } as unknown as ChoiceRefsView,
            { level: 1, scores, skills: {}, classMode: true }
        );

        expect(Object.fromEntries(skillCounts ?? [])).toEqual({
            insight: 2,
            religion: 1,
        });
    });
});

describe('issueFor', () => {
    it('ignores Zod issues whose path is an array', () => {
        expect(issueFor([{ path: ['name'] } as never], 'name')).toBeUndefined();
    });

    it('matches the path and its children', () => {
        const issues: ChoiceIssue[] = [
            {
                path: 'raceChoices.x.0',
                code: 'CHOICE_INCOMPLETE',
                message: 'm',
            },
        ];

        expect(issueFor(issues, 'raceChoices.x')).toBe('m');
        expect(issueFor(issues, 'raceChoices.y')).toBeUndefined();
    });
});
