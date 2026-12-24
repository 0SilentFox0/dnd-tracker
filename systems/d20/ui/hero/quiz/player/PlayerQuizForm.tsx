'use client';

import { useTranslations } from 'next-intl';
import { Dices, Sparkles } from 'lucide-react';

import { AbilityScoresPicker } from './AbilityScoresPicker';
import { DraftBiographyQuestion } from './DraftBiographyQuestion';
import { DraftGoalsQuestion } from './DraftGoalsQuestion';
import { DraftRegenerateBar } from './DraftRegenerateBar';
import { DraftSubmittedScreen } from './DraftSubmittedScreen';

import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import { QuizChoiceBoard } from '@/systems/d20/ui/hero/quiz/board/QuizChoiceBoard';
import { QuizCombatBoard } from '@/systems/d20/ui/hero/quiz/board/QuizCombatBoard';
import { CharacterQuizBody } from '@/components/characters/quiz/CharacterQuizBody';
import { QuizExtras } from '@/components/characters/quiz/extras/QuizExtras';
import { QuizBackgroundQuestion } from '@/systems/d20/ui/hero/quiz/QuizBackgroundQuestion';
import { QuizHeroPreview } from '@/components/characters/quiz/QuizHeroPreview';
import { QuizClassTiles } from '@/systems/d20/ui/hero/quiz/QuizClassTiles';
import {
    QuizNameField,
    QuizRaceTiles,
} from '@/components/characters/quiz/QuizIdentityTiles';
import type { QuizRenderers } from '@/components/characters/quiz/QuizQuestionList';
import { QuizSkillsBoard } from '@/components/characters/quiz/QuizSkillsBoard';
import { ChecklistIcon } from '@/components/hud/icons/battle/game';
import { HudPage } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { QuizFooter } from '@/components/quiz/QuizFooter';
import { QuizHeader } from '@/components/quiz/QuizHeader';
import type { PortraitAction } from '@/components/quiz/QuizPortraitDialog';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { Input } from '@/components/ui/input';
import { usePlayerQuiz } from '@/systems/d20/hooks/hero';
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

    const {
        draft,
        quiz,
        board,
        skills,
        options,
        background,
        revealed,
        blockedReason,
        footer,
        preview,
        onSubmit,
    } = usePlayerQuiz({ campaignId, characterId, initial });

    const { form, generate, submit, scoreStatus, reveal, ai } = draft;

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
        choices: () => <QuizChoiceBoard board={board} />,
        biography: () => <DraftBiographyQuestion draft={draft} />,
        goals: () => <DraftGoalsQuestion form={form} />,
    };

    const portraitActions: PortraitAction[] = [
        {
            id: 'random',
            label: tDraft('otherPortrait'),
            icon: Dices,
            disabled: !generate.canPortrait,
            onClick: generate.portrait,
        },
        ...(ai.avatar.available
            ? [
                  {
                      id: 'ai',
                      label: tDraft(
                          ai.avatar.isPending ? 'aiAvatarPending' : 'aiAvatar'
                      ),
                      icon: Sparkles,
                      disabled:
                          ai.avatar.isPending || !values.name || !values.race,
                      onClick: ai.avatar.run,
                  },
              ]
            : []),
    ];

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
                            <QuizHeroPreview
                                hero={preview}
                                portrait={{
                                    src: preview.portrait,
                                    rolling: preview.portraitRolling,
                                    own: values.avatar ?? '',
                                    onChange: (v) => form.set('avatar', v),
                                    actions: portraitActions,
                                }}
                            />
                        ),
                        footer: (
                            <QuizFooter
                                nav={quiz}
                                missingLabel={(id) =>
                                    t(`missing.${id}` as Parameters<typeof t>[0])
                                }
                                revealed={revealed}
                                status={footer}
                                action={{
                                    label: tDraft('submit'),
                                    pendingLabel: tDraft('submitting'),
                                    pending: submit.isPending,
                                    disabled: !!blockedReason,
                                }}
                                cancelHref={`/campaigns/${campaignId}/character`}
                                extras={
                                    <QuizExtras
                                        quiz={quiz}
                                        renderers={renderers}
                                        disabled={reveal.rolling}
                                    />
                                }
                            />
                        ),
                    }}
                />
            </form>
        </HudPage>
    );
}
