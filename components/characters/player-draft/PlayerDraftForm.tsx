'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { AbilityScoresPicker } from './AbilityScoresPicker';
import { DraftBasicSection } from './DraftBasicSection';
import { DraftRegenerateBar } from './DraftRegenerateBar';
import { DraftStorySection } from './DraftStorySection';
import { DraftTabPane } from './DraftTabPane';

import { HeroLead } from '@/components/characters/basic/HeroLead';
import { SkillsLedger } from '@/components/characters/skills/SkillsLedger';
import { ChoicesEditor } from '@/components/choices/editor/ChoicesEditor';
import { HudForm, HudFormPage, type HudTab } from '@/components/hud/form';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { Button } from '@/components/ui/button';
import {
    useArchetypeOptions,
    useChoiceRefs,
    useDraftTabs,
    usePlayerDraftForm,
    useSkillLedger,
} from '@/lib/hooks/characters';
import { useEscape } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import { useRuleSystem } from '@/lib/hooks/systems';
import {
    draftTabAvailability,
    type DraftTabId,
} from '@/lib/utils/characters/draft-tabs';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { DraftInput } from '@/types/characters';

interface PlayerDraftFormProps {
    campaignId: string;
    characterId?: string;
    initial?: 'generate' | DraftInput;
}

export function PlayerDraftForm({
    campaignId,
    characterId,
    initial,
}: PlayerDraftFormProps) {
    const t = useTranslations('characters.draft');

    const tc = useTranslations('common');

    const { options: archetypes } = useArchetypeOptions();

    const { system: def } = useRuleSystem({ campaignId });

    const hasArchetype = !!def && statColumnsOf(def).has('archetype');

    const { data: races = [], isSuccess: racesLoaded } = useRaces(campaignId);

    const noRaces = racesLoaded && races.length === 0;

    const { form, choices, generate, ai, submit, scoreStatus, reveal } =
        usePlayerDraftForm({ campaignId, characterId, initial });

    const { values } = form;

    const refs = useChoiceRefs(campaignId, values.race);

    const { view: skillView } = useSkillLedger({
        campaignId,
        refs,
        state: choices.data,
        classMode: choices.enabled,
        level: 1,
        scores: values,
    });

    const busy = reveal.rolling;

    const { skip } = reveal;

    useEscape(busy, skip, {
        target: 'window',
        observe: true,
    });

    const disabledReason = busy
        ? t('waitAnimation')
        : noRaces
          ? t('noRaces')
          : !scoreStatus.valid
            ? t('fixScores')
            : !!form.classes && !values.classId
              ? t('classRequired')
              : null;

    const { choices: showChoices, skills: showSkills } = draftTabAvailability({
        refsReady: refs.ready,
        raceChoices: refs.race?.choices?.length ?? 0,
        classMode: choices.enabled,
        classPicked: !!values.classId,
        hasSkills: !!skillView,
    });

    const nav = useDraftTabs({
        available: { choices: showChoices, skills: showSkills },
        flags: {
            noRaces,
            raceMissing: !values.race && !!submit.error,
            classMissing: !!form.classes && !values.classId,
            scoresInvalid: !scoreStatus.valid,
            choicesIncomplete: submit.choiceIssues.length > 0,
        },
        submit: { error: submit.error, issues: submit.choiceIssues },
    });

    const pane = (id: DraftTabId, children: ReactNode) => ({
        id,
        label: t(`tabs.${id}`),
        invalid: !!nav.errors[id],
        hidden: !nav.ids.includes(id),
        content: (
            <DraftTabPane busy={busy} onSkip={skip} onNext={nav.next}>
                {children}
            </DraftTabPane>
        ),
    });

    const tabs: HudTab<DraftTabId>[] = [
        pane(
            'basic',
            <>
                <DraftRegenerateBar
                    form={form}
                    generate={generate}
                    ai={ai}
                    busy={busy}
                />
                <DraftBasicSection
                    draft={{ form, reveal, generate, ai }}
                    options={{ races, archetypes, hasArchetype }}
                />
            </>
        ),
        pane(
            'scores',
            <AbilityScoresPicker
                form={form}
                scoreStatus={scoreStatus}
                reveal={reveal}
            />
        ),
        pane(
            'choices',
            showChoices && (
                <ChoicesEditor
                    state={choices}
                    refs={refs}
                    check={{ issues: submit.choiceIssues }}
                    hero={{
                        level: 1,
                        scores: {
                            strength: values.strength,
                            dexterity: values.dexterity,
                            constitution: values.constitution,
                            intelligence: values.intelligence,
                            wisdom: values.wisdom,
                            charisma: values.charisma,
                        },
                        skills: {},
                        classMode: choices.enabled && !!values.classId,
                    }}
                />
            )
        ),
        pane('skills', showSkills && skillView && <SkillsLedger view={skillView} hideBudget={['class']} />),
        pane('story', <DraftStorySection form={form} reveal={reveal} />),
    ];

    const actions = (
        <>
            <Button
                type="submit"
                form="player-draft"
                disabled={
                    noRaces ||
                    !scoreStatus.valid ||
                    (!!form.classes && !values.classId) ||
                    submit.isPending ||
                    busy
                }
            >
                {submit.isPending ? t('submitting') : t('submit')}
            </Button>
            <Button type="button" variant="outline" asChild>
                <Link href={`/campaigns/${campaignId}/character`}>
                    {tc('actions.cancel')}
                </Link>
            </Button>
        </>
    );

    return (
        <HudFormPage
            width="wide"
            actions={actions}
            header={{
                title: characterId ? t('titleEdit') : t('titleNew'),
                aside: t('aside'),
                lead: (
                    <HeroLead
                        hero={{
                            name: values.name,
                            avatar: values.avatar ?? '',
                            race: values.race,
                        }}
                        races={races}
                        onAvatar={(value) => form.set('avatar', value)}
                    />
                ),
            }}
        >
            <OnboardingHint id="player.draft" className="mb-3" />
            <HudForm
                id="player-draft"
                tabs={tabs}
                tab={nav.tab}
                onTabChange={nav.setTab}
                tabStyles={{ trigger: 'max-sm:px-1.5 max-sm:text-sm' }}
                error={submit.error ?? disabledReason}
                onSubmit={(e) => {
                    e.preventDefault();
                    submit.run(refs.ready ? refs : undefined);
                }}
            />
        </HudFormPage>
    );
}
