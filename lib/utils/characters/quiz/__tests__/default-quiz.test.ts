import { describe, expect, it } from 'vitest';

import { buildDefaultQuiz } from '../default-quiz';
import {
    missingRequired,
    visibleExtras,
    visibleQuestions,
    visibleSteps,
} from '../steps';

import type { CharacterFormData } from '@/types/characters';
import type { QuizMode, QuizRole } from '@/types/characters/quiz';

const values = {
    basicInfo: { name: '', race: '', class: '' },
} as CharacterFormData;

const ids = (
    caps: Parameters<typeof buildDefaultQuiz>[0],
    mode: QuizMode = 'advanced'
) =>
    visibleSteps(buildDefaultQuiz(caps), { mode, role: 'dm', values }).flatMap(
        (s) =>
            visibleQuestions(s, { mode, role: 'dm', values }).map((x) => x.id)
    );

describe('buildDefaultQuiz', () => {
    it('omits race/class without caps, keeps archetype', () => {
        const list = ids({
            lineage: false,
            classes: false,
            archetype: true,
            alignments: false,
        });

        expect(list).not.toContain('race');
        expect(list).not.toContain('class');
        expect(list).toContain('archetype');
    });

    it('has race, class and advanced alignment with all caps', () => {
        const caps = {
            lineage: true,
            classes: true,
            archetype: true,
            alignments: true,
        };

        expect(ids(caps)).toEqual(
            expect.arrayContaining(['race', 'class', 'alignment'])
        );
        expect(ids(caps, 'quick')).not.toContain('alignment');
    });

    it('never yields an empty visible step', () => {
        const def = buildDefaultQuiz({
            lineage: false,
            classes: false,
            archetype: false,
            alignments: false,
        });

        for (const mode of ['quick', 'advanced'] as QuizMode[])
            for (const role of ['dm', 'player'] as QuizRole[])
                for (const s of visibleSteps(def, { mode, role, values }))
                    expect(
                        visibleQuestions(s, { mode, role, values }).length
                    ).toBeGreaterThan(0);
    });

    it('keeps archetype optional and personal ability non-required', () => {
        const def = buildDefaultQuiz({
            lineage: false,
            classes: false,
            archetype: true,
            alignments: false,
        });

        expect(
            missingRequired(def, { mode: 'quick', role: 'dm', values }).map(
                (m) => m.questionId
            )
        ).toEqual(['name']);
    });

    it('puts the core score inputs in quick mode', () => {
        expect(
            ids(
                {
                    lineage: false,
                    classes: false,
                    archetype: false,
                    alignments: false,
                },
                'quick'
            )
        ).toContain('combatScores');
    });

    it('requires name and race/class when present', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: false,
            alignments: false,
        });

        expect(
            missingRequired(def, { mode: 'quick', role: 'dm', values }).map(
                (m) => m.questionId
            )
        ).toEqual(['name', 'race', 'class']);
    });

    it('keeps the same steps in quick mode, with skills added in detailed', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: true,
            alignments: true,
        });

        const ids = (mode: QuizMode) =>
            visibleSteps(def, { mode, role: 'dm', values }).map((s) => s.id);

        expect(ids('quick')).toEqual([
            'basics',
            'combat',
            'abilities',
            'choices',
            'story',
        ]);
        expect(ids('advanced')).toEqual([
            'basics',
            'combat',
            'abilities',
            'skills',
            'choices',
            'story',
        ]);
    });

    it('without the boards of a system keeps the scores and moves the combat fields to them', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: false,
            alignments: false,
            combat: false,
            choices: false,
        });

        const ctx = {
            mode: 'advanced' as QuizMode,
            role: 'dm' as QuizRole,
            values,
        };

        const steps = visibleSteps(def, ctx);

        expect(steps.map((s) => s.id)).toEqual([
            'basics',
            'abilities',
            'skills',
            'story',
        ]);
        expect(visibleQuestions(steps[1], ctx).map((x) => x.id)).toContain(
            'combatScores'
        );
        expect(
            visibleExtras(steps[1], ctx).map((x) => x.question.id)
        ).toContain('combatFields');
    });

    it('keeps basics compact in detailed mode, rare fields go to extras', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: true,
            alignments: true,
            backgrounds: true,
            extraBasics: [{ id: 'variant', kind: 'custom', extra: true }],
        });

        const ctx = {
            mode: 'advanced' as QuizMode,
            role: 'dm' as QuizRole,
            values: {
                basicInfo: { ...values.basicInfo, type: 'player' },
            } as CharacterFormData,
        };

        const [basics] = def.steps;

        expect(
            visibleQuestions(basics, ctx)
                .filter((x) => !x.extra)
                .map((x) => x.id)
        ).toEqual(['name', 'race', 'class', 'background', 'controller']);
        expect(visibleExtras(basics, ctx).map((x) => x.question.id)).toEqual([
            'variant',
            'archetype',
            'alignment',
            'details',
        ]);
    });
});
