'use client';

import { QuizChoiceBoard } from './board/QuizChoiceBoard';
import { QuizCombatBoard } from './board/QuizCombatBoard';
import { QuizBackgroundCreate } from './QuizBackgroundCreate';
import { QuizBackgroundQuestion } from './QuizBackgroundQuestion';
import { QuizClassRows } from './QuizClassRows';
import { QuizClassTiles } from './QuizClassTiles';

import { DmQuizView } from '@/components/characters/quiz/DmQuizView';
import { QuizRoleFields } from '@/components/characters/quiz/extras/QuizRoleFields';
import type { QuizRenderers } from '@/components/characters/quiz/QuizQuestionList';
import { QuizSkillsBoard } from '@/components/characters/quiz/QuizSkillsBoard';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    skillCards,
} from '@/lib/utils/systems-kit/hero';
import { D20_SKILLS } from '@/systems/d20/constants/skills';
import { useHeroQuiz } from '@/systems/d20/hooks/hero';
import { previewScores } from '@/systems/d20/rules/quiz/preview-scores';
import { QuizSubraceField } from '@/systems/d20/ui/hero/lineage/QuizSubraceField';

interface DmQuizFormProps {
    campaignId: string;
    characterType: CharacterTypeValue;
    system: SystemSelection;
}

export function DmQuizForm(props: DmQuizFormProps) {
    const { campaignId } = props;

    const { dm, classMode, setClasses, board, ledger, background } =
        useHeroQuiz(props);

    const { basicInfo, abilityScores, skills } = dm.form;

    const { level, classes = [], background: story } = basicInfo.data;

    const cls = classMode.byId[classes[0]?.classId ?? ''];

    const renderers: QuizRenderers = {
        ...(classMode.enabled && {
            class: () => (
                <QuizClassTiles
                    classes={classMode.classes}
                    value={classes[0]?.classId}
                    onPick={(classId) =>
                        setClasses([{ classId, level: level || 1 }])
                    }
                />
            ),
            details: () => (
                <QuizRoleFields
                    basicInfo={basicInfo}
                    progression
                >
                    <QuizClassRows
                        basicInfo={basicInfo}
                        classMode={classMode}
                    />
                </QuizRoleFields>
            ),
        }),
        subrace: () => (
            <QuizSubraceField
                basicInfo={basicInfo}
                race={dm.race}
            />
        ),
        background: () => (
            <QuizBackgroundQuestion
                background={background}
                action={
                    <QuizBackgroundCreate
                        campaignId={campaignId}
                        onCreated={background.pick}
                    />
                }
            />
        ),
        combat: () => <QuizCombatBoard campaignId={campaignId} board={board} />,
        skills: () => (
            <QuizSkillsBoard
                cards={skillCards({
                    view: ledger.view,
                    scores: board.finalScores,
                    manual: skills.data.skills,
                    skills: D20_SKILLS,
                    saves: {
                        manual: skills.data.savingThrows,
                        fromClass: skills.classSaves,
                    },
                })}
                budget={ledger.view?.budget}
                actions={{
                    cycleSkill: ledger.cycle ?? skills.handlers.toggleSkill,
                    toggleSave: skills.handlers.toggleSavingThrow,
                }}
            />
        ),
        choices: () => <QuizChoiceBoard campaignId={campaignId} board={board} />,
    };

    return (
        <DmQuizView
            dm={dm}
            renderers={renderers}
            hero={{
                card: {
                    scores: previewScores({
                        ...abilityScores.data,
                        ...board.finalScores,
                    }),
                    ...(cls && { className: cls.name }),
                },
                facts: classMode.enabled
                    ? [{ kind: 'background', text: story ?? '' }]
                    : [],
                features: { cls, feat: background.feat },
            }}
            classArmor={
                classMode.enabled && classes.length > 0 ? null : undefined
            }
        />
    );
}
