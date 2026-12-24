'use client';

import { useTranslations } from 'next-intl';
import { Dices, Sparkles } from 'lucide-react';

import { DraftRegenerateBar } from './DraftRegenerateBar';
import { DraftSubmittedScreen } from './DraftSubmittedScreen';
import { usePlayerQuizRenderers } from './usePlayerQuizRenderers';

import { CharacterQuizBody } from '@/components/characters/quiz/CharacterQuizBody';
import { QuizExtras } from '@/components/characters/quiz/extras/QuizExtras';
import { QuizHeroPreview } from '@/components/characters/quiz/QuizHeroPreview';
import { HudPage } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { QuizFooter } from '@/components/quiz/QuizFooter';
import { QuizHeader } from '@/components/quiz/QuizHeader';
import type { PortraitAction } from '@/components/quiz/QuizPortraitDialog';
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

    const view = usePlayerQuiz({ campaignId, characterId, initial });

    const { draft, quiz, revealed, blockedReason, footer, preview, onSubmit } =
        view;

    const { form, generate, submit, reveal, ai } = draft;

    const { values } = form;

    const renderers = usePlayerQuizRenderers(campaignId, view);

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
            <OnboardingHint id="player.draft" className="quiz-hint mb-3" />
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
