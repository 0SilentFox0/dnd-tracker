'use client';

import { useTranslations } from 'next-intl';

import { AbilityScoresPicker } from './AbilityScoresPicker';
import { DraftBiographyQuestion } from './DraftBiographyQuestion';
import { DraftGoalsQuestion } from './DraftGoalsQuestion';

import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import {
    QuizNameField,
    QuizRaceTiles,
} from '@/components/characters/quiz/QuizIdentityTiles';
import type { QuizRenderers } from '@/components/characters/quiz/QuizQuestionList';
import { QuizSkillsBoard } from '@/components/characters/quiz/QuizSkillsBoard';
import { ChecklistIcon } from '@/components/hud/icons/battle/game';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { Input } from '@/components/ui/input';
import type { PlayerQuizView } from '@/systems/d20/hooks/hero';
import { QuizChoiceBoard } from '@/systems/d20/ui/hero/quiz/board/QuizChoiceBoard';
import { QuizCombatBoard } from '@/systems/d20/ui/hero/quiz/board/QuizCombatBoard';
import { QuizBackgroundQuestion } from '@/systems/d20/ui/hero/quiz/QuizBackgroundQuestion';
import { QuizClassTiles } from '@/systems/d20/ui/hero/quiz/QuizClassTiles';
import type { DraftInput } from '@/types/characters';

/** Answers of the player quiz by question id */
export function usePlayerQuizRenderers(
    campaignId: string,
    { draft, board, skills, options, background }: PlayerQuizView
): QuizRenderers {
    const t = useTranslations('characterQuiz');

    const tDraft = useTranslations('characters.draft');

    const { form, generate, scoreStatus, reveal } = draft;

    const { values } = form;

    return {
        name: ({ invalid }) => (
            <QuizNameField
                value={values.name}
                onChange={(v) => form.set('name', v)}
                onGenerate={generate.name}
                invalid={invalid}
            />
        ),
        race: () => (
            <QuizRaceTiles
                races={options.races}
                value={values.race}
                onPick={(name) => form.set('race', name)}
                empty={tDraft('noRaces')}
            />
        ),
        class: () =>
            form.classes ? (
                <QuizClassTiles
                    classes={form.classes.list}
                    value={values.classId}
                    onPick={form.classes.set}
                />
            ) : (
                <Input
                    value={values.class}
                    aria-label={t('q.class.title')}
                    maxLength={100}
                    placeholder={tDraft('classExample')}
                    onChange={(e) => form.set('class', e.target.value)}
                />
            ),
        background: () => <QuizBackgroundQuestion background={background} />,
        archetype: () => (
            <SelectQuestion
                options={options.archetypes.map((o) => ({
                    id: o.value,
                    label: o.label,
                }))}
                value={values.archetype}
                onChange={(v) =>
                    form.setArchetype(v as DraftInput['archetype'])
                }
                placeholder={t('q.archetype.title')}
            />
        ),
        alignment: () => (
            <AlignmentGrid
                id="alignment"
                value={values.alignment || null}
                onChange={(v) => form.set('alignment', v ?? '')}
                allowNone
            />
        ),
        combat: () => (
            <QuizCombatBoard campaignId={campaignId} board={board} />
        ),
        scores: () => (
            <AbilityScoresPicker
                form={form}
                scoreStatus={scoreStatus}
                reveal={reveal}
            />
        ),
        skills: () =>
            skills ? (
                <QuizSkillsBoard {...skills} />
            ) : (
                <BoardEmpty
                    icon={ChecklistIcon}
                    title={t('board.noSkills.title')}
                    text={t('board.noSkills.text')}
                />
            ),
        choices: () => (
            <QuizChoiceBoard campaignId={campaignId} board={board} />
        ),
        biography: () => <DraftBiographyQuestion draft={draft} />,
        goals: () => <DraftGoalsQuestion form={form} />,
    };
}
