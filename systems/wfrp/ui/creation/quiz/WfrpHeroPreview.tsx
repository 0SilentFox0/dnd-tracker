'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { WfrpDraftFormState } from '../types';
import { statsOf } from './helpers';

import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import { QuizPortraitDialog } from '@/components/quiz/QuizPortraitDialog';
import { alternate } from '@/lib/utils/characters/quiz/features';
import { heroPortrait } from '@/lib/utils/characters/quiz/preview';
import type { CharacteristicKey } from '@/systems/wfrp/rules/characteristics/keys';
import type { HeroFeature } from '@/types/quiz';

const TALENTS_SHOWN = 4;

export function WfrpHeroPreview({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation');

    const tp = useTranslations('characterQuiz.preview');

    const tg = useTranslations('gameTerms.characteristics');

    const [open, setOpen] = useState(false);

    const { species, career, talents, canon, shown } = form;

    const { values, set } = form.identity;

    // an existing draft has no species here: only its person is edited
    const race = species.data.find((s) => s.race.id === species.selected)?.race;

    const className = career.careerId
        ? String(shown('career0', form.careerName(career.careerId)))
        : '';

    const src = heroPortrait(values.avatar, race?.icon);

    const listOf = (
        source: HeroFeature['source'],
        titles: string[]
    ): HeroFeature[] =>
        titles.map((title, i) => ({
            id: `${source}-${i}`,
            title,
            text: t(`talents.from.${source}`),
            source,
        }));

    const chosen = (canon?.speciesTalents.picked ?? []).filter(Boolean);

    const job = canon?.careerTalent.picked;

    const items = alternate([
        listOf('race', [...talents.fixed, ...chosen].map(talents.names)),
        listOf('class', job ? [talents.names(job)] : []),
        listOf(
            'background',
            talents.rolled.map((id, i) =>
                String(shown(`talent${i}`, talents.names(id)))
            )
        ),
    ]).slice(0, TALENTS_SHOWN);

    return (
        <>
            <HeroPreviewCard<CharacteristicKey>
                preview={{
                    name: values.name,
                    race: race?.name ?? '',
                    className,
                    background: '',
                    scores: race
                        ? statsOf(form).rows.map(({ key, total }) => ({
                              key,
                              value: total,
                          }))
                        : [],
                }}
                portrait={{
                    src,
                    edit: { label: tp('edit'), onClick: () => setOpen(true) },
                }}
                placeholders={{ name: tp('unnamed'), empty: '—' }}
                facts={
                    race
                        ? [
                              { kind: 'race', text: race.name },
                              { kind: 'class', text: className },
                          ]
                        : []
                }
                {...(race && {
                    scoresTitle: t('stats.title'),
                    features: {
                        title: t('wizard.steps.talents'),
                        empty: t('talents.empty'),
                        items,
                    },
                })}
                abilityLabel={(key) => tg(`${key}.short`)}
            />
            <QuizPortraitDialog
                open={open}
                onOpenChange={setOpen}
                value={values.avatar ?? ''}
                photo={{ src }}
                onChange={(avatar) => set({ avatar })}
            />
        </>
    );
}
