'use client';

import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { QuizChoiceBoard } from '@/systems/d20/ui/hero/quiz/board/QuizChoiceBoard';
import { QuizCombatBoard } from '@/systems/d20/ui/hero/quiz/board/QuizCombatBoard';
import { QuizExtras } from './extras/QuizExtras';
import { QuizRoleFields } from './extras/QuizRoleFields';
import { QuizSubraceField } from './extras/QuizSubraceField';
import { CharacterQuizBody } from './CharacterQuizBody';
import { QuizBackgroundCreate } from '@/systems/d20/ui/hero/quiz/QuizBackgroundCreate';
import { QuizBackgroundQuestion } from '@/systems/d20/ui/hero/quiz/QuizBackgroundQuestion';
import { QuizHeroPreview } from './QuizHeroPreview';
import { QuizClassQuestion } from '@/systems/d20/ui/hero/quiz/QuizClassQuestion';
import { QuizNameField, QuizRaceQuestion } from './QuizIdentityTiles';
import { QuizModeToggle } from './QuizModeToggle';
import type { QuizRenderers } from './QuizQuestionList';
import { QuizSkillsBoard } from './QuizSkillsBoard';

import { CharacterAbilitiesSection } from '@/components/characters/abilities/CharacterAbilitiesSection';
import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import { subraceOptions } from '@/components/characters/basic/SubraceField';
import { SystemFormFields } from '@/components/characters/stats/SystemFormFields';
import { HudPage } from '@/components/hud/page';
import { QuizFooter } from '@/components/quiz/QuizFooter';
import { QuizHeader } from '@/components/quiz/QuizHeader';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { systemUiOf } from '@/components/systems';
import { SelectField } from '@/components/ui/select-field';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useCampaignMembers } from '@/lib/hooks/campaigns';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero';
import {
    useArchetypeOptions,
    useCharacterForm,
    useCharacterQuiz,
    useCreateCharacter,
    useFirstOption,
} from '@/lib/hooks/characters';
import {
    useChoiceRefs,
    useClassEntriesField,
    useDmQuizChoices,
    useOpenSpellPicks,
    useQuizCreate,
} from '@/systems/d20/hooks/hero';
import { useClassMode } from '@/systems/d20/hooks/classes';
import { useRaces } from '@/lib/hooks/races';
import { useCampaignSystem } from '@/lib/hooks/systems';
import type { Locale } from '@/lib/i18n/config';
import { memberOptions } from '@/lib/utils/campaigns/member-options';
import { createRng, generateName } from '@/lib/utils/characters/generate';
import { issueStep } from '@/systems/d20/rules/quiz/board';
import { buildDefaultQuiz } from '@/lib/utils/characters/quiz/default-quiz';
import { heroFeatures } from '@/lib/utils/characters/quiz/features';
import {
    buildHeroPreview,
    heroPortrait,
} from '@/lib/utils/characters/quiz/preview';
import { skillCards } from '@/lib/utils/characters/skills/cards';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { HeroFeature } from '@/types/quiz';

const FORM_ID = 'character-quiz-form';

type CharacterQuizFormProps = {
    campaignId: string;
    characterType: CharacterTypeValue;
    systemKey: string;
};

export function CharacterQuizForm({
    campaignId: id,
    characterType,
    systemKey,
}: CharacterQuizFormProps) {
    const t = useTranslations('characterQuiz');

    const tc = useTranslations('common');

    const locale = useLocale() as Locale;

    const { members, isLoading: membersLoading } = useCampaignMembers(id);

    const { data: races = [] } = useRaces(id);

    const classMode = useClassMode(id);

    const { def: system, system: current } = useCampaignSystem(id, systemKey);

    const Ui = systemUiOf(current.key, current.modules);

    const hasClasses = statColumnsOf(system).has('classes');

    const { options: archetypeOptions } = useArchetypeOptions();

    const refsRef = useRef<ChoiceRefsView | null>(null);

    const openSpellsRef = useRef(0);

    const create = useCreateCharacter(id);

    const { submit, issues, clearIssues } = useQuizCreate(id, {
        refs: refsRef,
        openSpells: openSpellsRef,
        create: create.mutateAsync,
    });

    const {
        status: { isLoading, error },
        formData,
        basicInfo,
        skills,
        abilities,
        actions: { handleSubmit, setFormData },
        ...bindings
    } = useCharacterForm({
        type: characterType,
        requireRace: system.lineage,
        requireClass: hasClasses,
        seedCharacteristics: system.characteristics.defaults,
        recommendScores: classMode.byId,
        classesById: classMode.byId,
        onSubmit: submit,
    });

    const refs = useChoiceRefs(id, basicInfo.data.race);

    const heroClassMode =
        classMode.enabled &&
        (basicInfo.data.classes ?? []).some((e) => e.classId);

    const openSpells = useOpenSpellPicks(refs, formData, heroClassMode);

    const { board, ledger, background } = useDmQuizChoices({
        campaignId: id,
        refs,
        form: {
            data: formData,
            set: setFormData,
            setSkillLevel: skills.handlers.setSkillLevel,
        },
        classMode: { enabled: classMode.enabled, hero: heroClassMode },
        issues: { list: issues, clear: clearIssues },
    });

    useEffect(() => {
        refsRef.current = refs;
        openSpellsRef.current = openSpells;
    }, [refs, openSpells]);

    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

    useFirstOption(
        basicInfo.data.race,
        system.lineage ? races[0]?.name : undefined,
        (name) => basicInfo.set('race', name)
    );

    useFirstOption(
        basicInfo.data.classes?.[0]?.classId,
        classMode.enabled ? classMode.classes[0]?.id : undefined,
        (classId) => setClasses([{ classId, level: basicInfo.data.level || 1 }])
    );

    const race = races.find((r) => r.name === basicInfo.data.race);

    const subraces = subraceOptions(race);

    const hasSubraces = subraces.length > 0;

    // any race, not the picked one: the set of steps must not jump
    const racesHaveChoices = races.filter((r) => r.choices?.length).length > 0;

    const showSkills = !!Ui && !Ui.hideProgression;

    const def = useMemo(
        () =>
            buildDefaultQuiz({
                lineage: system.lineage,
                classes: hasClasses,
                archetype:
                    statColumnsOf(system).has('archetype') &&
                    !classMode.enabled,
                backgrounds: classMode.enabled,
                subrace: hasSubraces,
                alignments: !!system.identity.alignments,
                combat: !!Ui,
                skills: showSkills,
                choices: racesHaveChoices || classMode.enabled,
            }),
        [
            system,
            hasClasses,
            classMode.enabled,
            Ui,
            showSkills,
            racesHaveChoices,
            hasSubraces,
        ]
    );

    const quiz = useCharacterQuiz({
        def,
        values: formData,
        role: 'dm',
        storageKey: `character-quiz:${id}`,
    });

    const [revealed, setRevealed] = useState(false);

    const [seenIssues, setSeenIssues] = useState(issues);

    if (seenIssues !== issues) {
        setSeenIssues(issues);

        if (issues.length > 0) {
            setRevealed(true);
            quiz.goTo(issueStep(board.combat, issues));
        }
    }

    const classNames = useMemo(
        () => Object.fromEntries(classMode.classes.map((c) => [c.id, c.name])),
        [classMode.classes]
    );

    const preview = buildHeroPreview(
        {
            ...formData,
            abilityScores: { ...formData.abilityScores, ...board.finalScores },
        },
        { classNames }
    );

    const detailsClassMode =
        classMode.enabled && Ui && !Ui.hideProgression ? classMode : undefined;

    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
        if (!quiz.canCreate) {
            e.preventDefault();
            setRevealed(true);
            quiz.goToFirstMissing();

            return;
        }

        void handleSubmit(e);
    };

    const combatPart = (part: 'first' | 'second') =>
        Ui && (
            <Ui.StatsFields
                bindings={{ basicInfo, skills, abilities, ...bindings }}
                campaignId={id}
                mode="create"
                part={part}
                extraFields={
                    <SystemFormFields
                        campaignId={id}
                        combatStats={bindings.combatStats}
                    />
                }
                classArmor={
                    classMode.enabled &&
                    (basicInfo.data.classes ?? []).length > 0
                        ? null
                        : undefined
                }
            />
        );

    const renderers: QuizRenderers = {
        name: ({ invalid }) => (
            <QuizNameField
                value={basicInfo.data.name}
                onChange={(v) => basicInfo.set('name', v)}
                onGenerate={() =>
                    basicInfo.set(
                        'name',
                        generateName(
                            basicInfo.data.race,
                            createRng(Date.now()),
                            locale
                        )
                    )
                }
                invalid={invalid}
            />
        ),
        controller: () => (
            <SelectField
                id="controlledBy"
                value={basicInfo.data.controlledBy}
                onValueChange={(v) => basicInfo.set('controlledBy', v)}
                aria-label={t('q.controller.title')}
                placeholder={t('q.controller.placeholder')}
                options={memberOptions(members)}
                triggerClassName="w-full"
            />
        ),
        race: () => <QuizRaceQuestion races={races} basicInfo={basicInfo} />,
        class: () => (
            <QuizClassQuestion basicInfo={basicInfo} classMode={classMode} />
        ),
        background: () => (
            <QuizBackgroundQuestion
                background={background}
                action={
                    <QuizBackgroundCreate
                        campaignId={id}
                        onCreated={background.pick}
                    />
                }
            />
        ),
        subrace: () => (
            <QuizSubraceField
                options={subraces}
                value={basicInfo.data.subrace || ''}
                onChange={(v) => basicInfo.set('subrace', v)}
            />
        ),
        archetype: () => (
            <SelectQuestion
                options={archetypeOptions.map((o) => ({
                    id: o.value,
                    label: o.label,
                }))}
                value={basicInfo.data.archetype || ''}
                onChange={(v) => basicInfo.set('archetype', v)}
                placeholder={t('q.archetype.title')}
            />
        ),
        alignment: () => (
            <AlignmentGrid
                id="alignment"
                value={basicInfo.data.alignment || null}
                onChange={(v) => basicInfo.set('alignment', v ?? '')}
                allowNone
            />
        ),
        details: () => (
            <QuizRoleFields
                basicInfo={basicInfo}
                classMode={detailsClassMode}
                progression={!Ui?.hideProgression}
                freeSubclass={hasClasses}
            />
        ),
        combat: () => <QuizCombatBoard campaignId={id} board={board} />,
        combatScores: () => combatPart('first'),
        combatFields: () => combatPart('second'),
        personalAbility: () => (
            <CharacterAbilitiesSection campaignId={id} abilities={abilities} />
        ),
        skills: () => (
            <QuizSkillsBoard
                cards={skillCards({
                    view: ledger.view,
                    scores: board.finalScores,
                    manual: skills.data.skills,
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
        choices: () => <QuizChoiceBoard board={board} />,
    };

    const archetype = basicInfo.data.archetype;

    const archetypeLabel =
        archetypeOptions.find((o) => o.value === archetype)?.label ?? archetype;

    const facts = (
        [
            ['race', system.lineage && preview.race],
            ['class', hasClasses && preview.className],
            ['class', !hasClasses && archetypeLabel],
            ['background', classMode.enabled && preview.background],
        ] satisfies [HeroFeature['source'], string | false | undefined][]
    ).flatMap(([kind, text]) =>
        text === false || text === undefined ? [] : [{ kind, text }]
    );

    return (
        <HudPage width="wide" className="md:py-3">
            <form id={FORM_ID} onSubmit={onSubmit} noValidate>
                <CharacterQuizBody
                    quiz={quiz}
                    renderers={renderers}
                    revealed={revealed}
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
                                    card: preview,
                                    facts,
                                    features: heroFeatures({
                                        race,
                                        cls: classMode.byId[
                                            basicInfo.data.classes?.[0]
                                                ?.classId ?? ''
                                        ],
                                        feat: background.feat,
                                    }),
                                }}
                                portrait={{
                                    src: heroPortrait(
                                        basicInfo.data.avatar,
                                        race?.icon
                                    ),
                                    own: basicInfo.data.avatar || '',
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
                                status={{ error }}
                                action={{
                                    label: t('create'),
                                    pendingLabel: tc('actions.creating'),
                                    pending: isLoading || create.isSuccess,
                                    disabled: membersLoading,
                                }}
                                cancelHref={`/campaigns/${id}/dm/characters`}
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
