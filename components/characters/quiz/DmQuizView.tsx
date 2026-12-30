'use client';

import { useTranslations } from 'next-intl';

import { QuizExtras } from './extras/QuizExtras';
import { CharacterQuizBody } from './CharacterQuizBody';
import { QuizHeroPreview } from './QuizHeroPreview';
import { QuizModeToggle } from './QuizModeToggle';
import type { QuizRenderers } from './QuizQuestionList';
import { useDmQuizRenderers } from './useDmQuizRenderers';

import { HudPage } from '@/components/hud/page';
import { QuizFooter } from '@/components/quiz/QuizFooter';
import { QuizHeader } from '@/components/quiz/QuizHeader';
import { type DmQuiz, useArchetypeOptions } from '@/lib/hooks/characters';
import {
    type FeatureSources,
    heroFeatures,
} from '@/lib/utils/characters/quiz/features';
import {
    buildHeroPreview,
    heroPortrait,
} from '@/lib/utils/characters/quiz/preview';
import type { HeroFeature, HeroPreview } from '@/types/characters/quiz';

type Fact = { kind: HeroFeature['source']; text: string };

interface DmQuizViewProps {
    dm: DmQuiz;
    /** Questions the system answers itself; they replace the shared ones */
    renderers?: QuizRenderers;
    /** What the system knows about the hero beyond the form */
    hero?: {
        card?: Partial<HeroPreview>;
        facts?: Fact[];
        features?: Omit<FeatureSources, 'race'>;
    };
    /** Armour comes from the class rows, the field only says so */
    classArmor?: null;
}

export function DmQuizView({
    dm,
    renderers: own,
    hero = {},
    classArmor,
}: DmQuizViewProps) {
    const t = useTranslations('characterQuiz');

    const tc = useTranslations('common');

    const { system, hasClasses, form, quiz, race, revealed, status } = dm;

    const { basicInfo, abilityScores } = form;

    const { archetype, avatar } = basicInfo.data;

    const { options: archetypes } = useArchetypeOptions(
        system.identity?.archetypes
    );

    const renderers = { ...useDmQuizRenderers(dm, classArmor), ...own };

    const card = {
        ...buildHeroPreview(
            basicInfo.data,
            system.heroBuild?.form.scores(abilityScores.data)
        ),
        ...hero.card,
    };

    const role = hasClasses
        ? card.className
        : (archetypes.find((o) => o.value === archetype)?.label ?? archetype);

    const facts: Fact[] = [
        ...(system.lineage ? [{ kind: 'race' as const, text: card.race }] : []),
        ...(typeof role === 'string'
            ? [{ kind: 'class' as const, text: role }]
            : []),
        ...(hero.facts ?? []),
    ];

    return (
        <HudPage width="wide" className="md:py-3">
            <form id="character-quiz-form" onSubmit={dm.onSubmit} noValidate>
                <CharacterQuizBody
                    quiz={quiz}
                    renderers={renderers}
                    revealed={revealed}
                    busy={{ on: dm.story.rolling, onSkip: dm.story.skip }}
                    slots={{
                        header: (
                            <QuizHeader
                                title={t('title')}
                                subtitle={t('subtitle')}
                            >
                                <QuizModeToggle quiz={quiz} />
                            </QuizHeader>
                        ),
                        preview: (
                            <QuizHeroPreview
                                hero={{
                                    card,
                                    facts,
                                    features: heroFeatures({
                                        race,
                                        ...hero.features,
                                    }),
                                }}
                                portrait={{
                                    src: heroPortrait(avatar, race?.icon),
                                    own: avatar || '',
                                    onChange: (v) => basicInfo.set('avatar', v),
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
                                status={{ error: status.error }}
                                action={{
                                    label: t('create'),
                                    pendingLabel: tc('actions.creating'),
                                    pending: status.pending,
                                    disabled: status.disabled,
                                }}
                                cancelHref={`/campaigns/${dm.campaignId}/dm/characters`}
                                extras={
                                    <QuizExtras
                                        quiz={quiz}
                                        renderers={renderers}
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
