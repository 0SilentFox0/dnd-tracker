'use client';

import type { ComponentType } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { CareerScreen } from './quiz/CareerScreen';
import { IdentityScreen } from './quiz/IdentityScreen';
import { SkillsScreen } from './quiz/SkillsScreen';
import { SpeciesScreen } from './quiz/SpeciesScreen';
import { StatsScreen } from './quiz/StatsScreen';
import { StoryScreen } from './quiz/StoryScreen';
import { TalentsScreen } from './quiz/TalentsScreen';
import { WfrpHeroPreview } from './quiz/WfrpHeroPreview';
import type { WfrpDraftFormState } from './types';

import { StepIndicator } from '@/components/common/shell/StepIndicator';
import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import {
    ChecklistIcon,
    MagicSwirlIcon,
    SpellBookIcon,
} from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { HudPage } from '@/components/hud/page';
import { QuizBusyGuard } from '@/components/quiz/QuizBusyGuard';
import { QuizFooter } from '@/components/quiz/QuizFooter';
import { QuizHeader } from '@/components/quiz/QuizHeader';
import {
    CompassStarIcon,
    CrestIcon,
    HeroIcon,
} from '@/components/quiz/QuizIcons';
import { QuizShell } from '@/components/quiz/QuizShell';
import { buttonVariants } from '@/components/ui/button';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useEscape } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/use-translator';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { WfrpDraftIdentityInput } from '@/systems/wfrpcreation/api/draft';
import { useWfrpDraftForm } from '@/systems/wfrpcreation/hooks';
import type { WfrpQuizStepId } from '@/systems/wfrpcreation/rules/quiz';

const STEPS: Record<
    WfrpQuizStepId,
    {
        Icon: ComponentType<GameIconProps>;
        Screen: ComponentType<{ form: WfrpDraftFormState }>;
    }
> = {
    species: { Icon: HeroIcon, Screen: SpeciesScreen },
    career: { Icon: CrestIcon, Screen: CareerScreen },
    stats: { Icon: CompassStarIcon, Screen: StatsScreen },
    skills: { Icon: ChecklistIcon, Screen: SkillsScreen },
    talents: { Icon: MagicSwirlIcon, Screen: TalentsScreen },
    story: { Icon: SpellBookIcon, Screen: StoryScreen },
    identity: { Icon: HeroIcon, Screen: IdentityScreen },
};

interface WfrpDraftFormProps {
    campaignId: string;
    characterId?: string;
    initialIdentity?: unknown;
    dm?: { characterType: CharacterTypeValue };
}

export function WfrpDraftForm({
    campaignId,
    characterId,
    initialIdentity,
    dm,
}: WfrpDraftFormProps) {
    const t = useTranslations('wfrpCreation');

    const tc = useTranslations('common.actions');

    const tg = useTranslations('gameTerms.ruleSystem');

    const form = useWfrpDraftForm({
        campaignId,
        characterId,
        initialIdentity: initialIdentity as WfrpDraftIdentityInput | undefined,
        dm,
    });

    const { load, quiz, reveal, species, submit } = form;

    useEscape(reveal.rolling, reveal.skip, { target: 'window', observe: true });

    const cancelHref = dm
        ? `/campaigns/${campaignId}/dm/characters`
        : `/campaigns/${campaignId}/character`;

    if (!characterId && load.error)
        return (
            <HudPage width="wide">
                <ErrorState error={load.error} onRetry={load.retry} />
            </HudPage>
        );

    if (!characterId && (load.isPending || !species.data.length))
        return (
            <HudPage width="wide">
                {load.isPending ? (
                    <LoadingState variant="form" label={t('species.loading')} />
                ) : (
                    <EmptyState
                        title={t('species.notReadyTitle')}
                        description={t('species.notReadyBody')}
                        action={
                            <Link
                                href={cancelHref}
                                className={buttonVariants({
                                    variant: 'outline',
                                })}
                            >
                                {tc('cancel')}
                            </Link>
                        }
                    />
                )}
            </HudPage>
        );

    const { Screen } = STEPS[quiz.step.id as WfrpQuizStepId];

    return (
        <HudPage width="wide" className="md:py-3">
            <form
                noValidate
                className="wfrp-quiz"
                onSubmit={(e) => {
                    e.preventDefault();
                    submit.onCreate();
                }}
            >
                <QuizShell
                    header={
                        <QuizHeader
                            title={t(
                                characterId ? 'wizard.titleEdit' : 'wizard.title'
                            )}
                            subtitle={
                                characterId
                                    ? t('identity.reopenNote')
                                    : tg('wfrp')
                            }
                        />
                    }
                    stepper={!characterId && <Stepper quiz={quiz} />}
                    preview={<WfrpHeroPreview form={form} />}
                    footer={
                        <Footer
                            form={form}
                            edit={!!characterId}
                            cancelHref={cancelHref}
                        />
                    }
                >
                    <QuizBusyGuard busy={reveal.rolling} onSkip={reveal.skip}>
                        <Screen form={form} />
                    </QuizBusyGuard>
                </QuizShell>
            </form>
        </HudPage>
    );
}

function Stepper({ quiz }: Pick<WfrpDraftFormState, 'quiz'>) {
    const t = useTranslations('wfrpCreation.wizard.steps');

    const tq = useTranslations('characterQuiz.stepper');

    return (
        <StepIndicator
            variant="quiz"
            steps={quiz.steps.map((s) => {
                const id = s.id as Exclude<WfrpQuizStepId, 'identity'>;

                const { Icon } = STEPS[id];

                const { filled, total } = quiz.progress[id];

                return {
                    id,
                    icon: <Icon aria-hidden />,
                    label: t(id),
                    done: filled === total,
                };
            })}
            current={quiz.step.id}
            onSelect={quiz.goTo}
            label={tq('label')}
            doneLabel={tq('done')}
        />
    );
}

function Footer({
    form,
    edit,
    cancelHref,
}: {
    form: WfrpDraftFormState;
    edit: boolean;
    cancelHref: string;
}) {
    const t = useTranslations('wfrpCreation');

    const te = useTranslator('wfrpCreation');

    const { quiz, submit, preview, revealed } = form;

    const textOf = (codes: string[]) =>
        codes
            .filter((code) => te.has(`errors.${code}`))
            .map((code) => te(`errors.${code}`))
            .join(' · ');

    const refused =
        submit.error &&
        (textOf(submit.issueCodes) ||
            errorMessage(submit.error, t('wizard.failed')));

    return (
        <QuizFooter
            nav={quiz}
            missingLabel={(id) => te(`missing.${id}`)}
            revealed={revealed}
            status={{
                error:
                    refused ||
                    textOf(form.stepErrors(quiz.step.id as WfrpQuizStepId)),
                notice:
                    quiz.isLast && preview?.ok && preview.experience > 0
                        ? t('identity.experience', { xp: preview.experience })
                        : null,
            }}
            action={{
                label: t(edit ? 'wizard.submitEdit' : 'wizard.submit'),
                pendingLabel: t('wizard.submitting'),
                pending: submit.isPending,
            }}
            cancelHref={cancelHref}
        />
    );
}
