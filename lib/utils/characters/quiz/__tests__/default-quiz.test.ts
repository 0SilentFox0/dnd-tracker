import { describe, expect, it } from 'vitest';

import { buildDefaultQuiz } from '../default-quiz';
import {
    MAX_QUESTIONS_PER_SCREEN,
    missingRequired,
    visibleQuestions,
    visibleScreens,
    visibleSteps,
} from '../steps';

import type { CharacterFormData } from '@/types/characters';
import type { QuizMode, QuizRole } from '@/types/quiz';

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

    it('never puts more than the cap on one screen, in any mode and role', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: true,
            alignments: true,
        });

        const playerValues = {
            basicInfo: { ...values.basicInfo, type: 'player' },
        } as CharacterFormData;

        for (const mode of ['quick', 'advanced'] as QuizMode[])
            for (const role of ['dm', 'player'] as QuizRole[])
                for (const v of [values, playerValues])
                    for (const s of visibleSteps(def, {
                        mode,
                        role,
                        values: v,
                    }))
                        for (const screen of visibleScreens(s, {
                            mode,
                            role,
                            values: v,
                        }))
                            expect(screen.questions.length).toBeLessThanOrEqual(
                                MAX_QUESTIONS_PER_SCREEN
                            );
    });

    it('keeps quick mode compact: 2 screens for basics, 1 elsewhere', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: true,
            alignments: true,
        });

        const ctx = {
            mode: 'quick' as QuizMode,
            role: 'dm' as QuizRole,
            values,
        };

        const counts = Object.fromEntries(
            visibleSteps(def, ctx).map((s) => [
                s.id,
                visibleScreens(s, ctx).length,
            ])
        );

        expect(counts).toEqual({
            basics: 2,
            combat: 1,
            abilities: 1,
            choices: 1,
        });
    });

    it('gives heavy custom sections their own screens', () => {
        const def = buildDefaultQuiz({
            lineage: true,
            classes: true,
            archetype: false,
            alignments: true,
        });

        const ctx = {
            mode: 'advanced' as QuizMode,
            role: 'dm' as QuizRole,
            values,
        };

        const screensOf = (stepId: string) =>
            visibleScreens(
                def.steps.filter((st) => st.id === stepId)[0],
                ctx
            ).map((sc) => sc.id);

        expect(screensOf('combat')).toEqual(['core', 'combat']);
        expect(screensOf('abilities')).toEqual(['scores', 'saves', 'skills']);
    });
});
