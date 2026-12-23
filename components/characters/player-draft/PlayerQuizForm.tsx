'use client';

import { useTranslations } from 'next-intl';

import { AbilityScoresPicker } from './AbilityScoresPicker';
import { DraftBiographyQuestion } from './DraftBiographyQuestion';
import { DraftGoalsQuestion } from './DraftGoalsQuestion';
import { DraftPortraitQuestion } from './DraftPortraitQuestion';
import { DraftRegenerateBar } from './DraftRegenerateBar';
import { DraftSubmittedScreen } from './DraftSubmittedScreen';

import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import { CharacterQuizBody } from '@/components/characters/quiz/CharacterQuizBody';
import { QuizFooter } from '@/components/characters/quiz/QuizFooter';
import { QuizHeader } from '@/components/characters/quiz/QuizHeader';
import {
    QuizClassTiles,
    QuizNameField,
    QuizRaceTiles,
} from '@/components/characters/quiz/QuizIdentityTiles';
import type { QuizRenderers } from '@/components/characters/quiz/QuizQuestionList';
import { SkillsLedger } from '@/components/characters/skills/SkillsLedger';
import { ChoicesEditor } from '@/components/choices/editor/ChoicesEditor';
import { HudPage } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { Input } from '@/components/ui/input';
import { scoresOf, usePlayerQuiz } from '@/lib/hooks/characters';
import type { DraftInput } from '@/types/characters';

interface PlayerQuizFormProps {
    campaignId: string;
    characterId?: string;
    initial?: 'generate' | DraftInput;
}

export function PlayerQuizForm({
    campaignId,
    characterId,
    initial,
}: PlayerQuizFormProps) {
    const t = useTranslations('characterQuiz');

    const tDraft = useTranslations('characters.draft');

    const tAbility = useTranslations('gameTerms.abilities');

    const {
        draft,
        quiz,
        refs,
        skillView,
        options,
        revealed,
        blockedReason,
        footer,
        preview,
        onSubmit,
    } = usePlayerQuiz({ campaignId, characterId, initial });

    const { form, choices, generate, submit, scoreStatus, reveal } = draft;

    const { values } = form;

    const renderers: QuizRenderers = {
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
        scores: () => (
            <AbilityScoresPicker
                form={form}
                scoreStatus={scoreStatus}
                reveal={reveal}
            />
        ),
        skills: () =>
            skillView && (
                <SkillsLedger view={skillView} hideBudget={['class']} bare />
            ),
        choices: () => (
            <div className="quiz-paged-body">
                <ChoicesEditor
                    state={choices}
                    refs={refs}
                    check={{ issues: submit.choiceIssues }}
                    hero={{
                        level: 1,
                        scores: scoresOf(values),
                        skills: {},
                        classMode: choices.enabled && !!values.classId,
                    }}
                />
            </div>
        ),
        portrait: () => <DraftPortraitQuestion draft={draft} />,
        biography: () => <DraftBiographyQuestion draft={draft} />,
        goals: () => <DraftGoalsQuestion form={form} />,
    };

    if (submit.isSuccess)
        return (
            <HudPage width="wide" className="md:py-3">
                <DraftSubmittedScreen campaignId={campaignId} />
            </HudPage>
        );

    return (
        <HudPage width="wide" className="md:py-3">
            <OnboardingHint id="player.draft" className="mb-3" />
            <form id="player-quiz-form" onSubmit={onSubmit} noValidate>
                <CharacterQuizBody
                    quiz={quiz}
                    renderers={renderers}
                    revealed={revealed}
                    busy={{ on: reveal.rolling, onSkip: reveal.skip }}
                    slots={{
                        header: (
                            <QuizHeader
                                title={t(
                                    characterId
                                        ? 'player.titleEdit'
                                        : 'player.titleNew'
                                )}
                                subtitle={t('player.subtitle')}
                            >
                                <DraftRegenerateBar
                                    generate={generate}
                                    busy={reveal.rolling}
                                />
                            </QuizHeader>
                        ),
                        preview: (
                            <HeroPreviewCard
                                preview={preview.card}
                                portrait={preview.portrait}
                                portraitRolling={preview.portraitRolling}
                                facts={preview.facts}
                                placeholders={{
                                    name: t('q.name.title'),
                                    empty: t('preview.empty'),
                                    edit: t('preview.edit'),
                                }}
                                onEdit={() => quiz.goTo('story')}
                                abilityLabel={(key) => tAbility(`${key}.short`)}
                            />
                        ),
                        footer: (
                            <QuizFooter
                                quiz={quiz}
                                revealed={revealed}
                                {...footer}
                                action={{
                                    label: tDraft('submit'),
                                    pendingLabel: tDraft('submitting'),
                                    pending: submit.isPending,
                                    disabled: !!blockedReason,
                                }}
                                cancelHref={`/campaigns/${campaignId}/character`}
                            />
                        ),
                    }}
                />
            </form>
        </HudPage>
    );
}
