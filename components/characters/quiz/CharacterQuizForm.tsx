'use client';

import {
    type FormEvent,
    type ReactNode,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { QuizChoicesQuestion } from './QuizChoicesQuestion';
import { QuizFooter } from './QuizFooter';
import { QuizHeader } from './QuizHeader';
import { QuizStepperBar } from './QuizStepperBar';

import { PortraitDialog } from '@/components/character-profile/sheet/PortraitDialog';
import { CharacterAbilitiesSection } from '@/components/characters/abilities/CharacterAbilitiesSection';
import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import { CharacterBasicInfo } from '@/components/characters/basic/CharacterBasicInfo';
import {
    SubraceField,
    subraceOptions,
} from '@/components/characters/basic/SubraceField';
import { CharacterSkillsSection } from '@/components/characters/skills/CharacterSkillsSection';
import { SystemFormFields } from '@/components/characters/stats/SystemFormFields';
import { HudPage } from '@/components/hud/page';
import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import { NameQuestion } from '@/components/quiz/NameQuestion';
import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import { QuizShell } from '@/components/quiz/QuizShell';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { TileQuestion } from '@/components/quiz/TileQuestion';
import { systemUiOf } from '@/components/systems';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useCampaignMembers } from '@/lib/hooks/campaigns';
import type { ChoiceRefsView } from '@/lib/hooks/characters';
import {
    useArchetypeOptions,
    useCharacterForm,
    useCharacterQuiz,
    useChoiceRefs,
    useClassEntriesField,
    useCreateCharacter,
    useOpenSpellPicks,
    useQuizCreate,
    useSkillLedger,
} from '@/lib/hooks/characters';
import { useClassMode } from '@/lib/hooks/classes';
import { useRaces } from '@/lib/hooks/races';
import { useCampaignSystem } from '@/lib/hooks/systems';
import type { Locale } from '@/lib/i18n/config';
import { formChoicesState } from '@/lib/utils/characters/choices/picks';
import { createRng, generateName } from '@/lib/utils/characters/generate';
import { buildDefaultQuiz } from '@/lib/utils/characters/quiz/default-quiz';
import { buildHeroPreview } from '@/lib/utils/characters/quiz/preview';
import { visibleQuestions } from '@/lib/utils/characters/quiz/steps';
import { clamp } from '@/lib/utils/common/clamp';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';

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

    const tAbility = useTranslations('gameTerms.abilities');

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

    const submitQuiz = useQuizCreate(id, {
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
        onSubmit: submitQuiz,
    });

    const refs = useChoiceRefs(id, basicInfo.data.race);

    const heroClassMode =
        classMode.enabled &&
        (basicInfo.data.classes ?? []).some((e) => e.classId);

    const openSpells = useOpenSpellPicks(refs, formData, heroClassMode);

    const { choices: formChoices } = formData;

    const { classes: formClasses } = formData.basicInfo;

    const choicesState = useMemo(
        () =>
            formChoicesState({
                choices: formChoices,
                basicInfo: { classes: formClasses },
            }),
        [formChoices, formClasses]
    );

    const ledger = useSkillLedger({
        campaignId: id,
        refs,
        state: choicesState,
        classMode: heroClassMode,
        level: basicInfo.data.level,
        scores: formData.abilityScores,
        manual: formData.skills.skills,
        setSkillLevel: skills.handlers.setSkillLevel,
    });

    const backgroundId = formData.choices?.backgroundId ?? '';

    const backgroundName = backgroundId
        ? refs.backgroundsById?.[backgroundId]?.name
        : '';

    useEffect(() => {
        if (!classMode.enabled || backgroundName === undefined) return;

        setFormData((prev) =>
            prev.basicInfo.background === backgroundName
                ? prev
                : {
                      ...prev,
                      basicInfo: {
                          ...prev.basicInfo,
                          background: backgroundName,
                      },
                  }
        );
    }, [classMode.enabled, backgroundName, setFormData]);

    useEffect(() => {
        refsRef.current = refs;
        openSpellsRef.current = openSpells;
    }, [refs, openSpells]);

    const race = races.find((r) => r.name === basicInfo.data.race);

    const raceHasChoices = (race?.choices?.length ?? 0) > 0;

    const showSkills = !!Ui && !Ui.hideProgression;

    const def = useMemo(
        () =>
            buildDefaultQuiz({
                lineage: system.lineage,
                classes: hasClasses,
                archetype:
                    statColumnsOf(system).has('archetype') && !classMode.enabled,
                alignments: !!system.identity.alignments,
                combat: !!Ui,
                skills: showSkills,
                choices: raceHasChoices || heroClassMode,
                dmDetails: false,
            }),
        [
            system,
            hasClasses,
            classMode.enabled,
            Ui,
            showSkills,
            raceHasChoices,
            heroClassMode,
        ]
    );

    const quiz = useCharacterQuiz({
        def,
        values: formData,
        role: 'dm',
        storageKey: `character-quiz:${id}`,
    });

    const [choicesPage, setChoicesPage] = useState(0);

    const [choicesPages, setChoicesPages] = useState(0);

    const choicesCurrent = clamp(choicesPage, 0, Math.max(0, choicesPages - 1));

    const [revealed, setRevealed] = useState(false);

    const [portraitOpen, setPortraitOpen] = useState(false);

    const classNames = useMemo(
        () => Object.fromEntries(classMode.classes.map((c) => [c.id, c.name])),
        [classMode.classes]
    );

    const preview = buildHeroPreview(formData, { classNames });

    const detailsClassMode =
        classMode.enabled && Ui && !Ui.hideProgression ? classMode : undefined;

    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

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

    const renderers: Record<string, () => ReactNode> = {
        name: () => (
            <NameQuestion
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
                invalid={
                    revealed &&
                    quiz.missing.some((m) => m.questionId === 'name')
                }
                labels={{
                    placeholder: t('q.name.title'),
                    generate: t('generateName'),
                }}
            />
        ),
        controller: () => (
            <SelectField
                id="controlledBy"
                value={basicInfo.data.controlledBy}
                onValueChange={(v) => basicInfo.set('controlledBy', v)}
                placeholder={t('q.controller.title')}
                options={members.map((m) => ({
                    value: m.id,
                    label: m.email
                        ? `${m.displayName} (${m.email})`
                        : m.displayName,
                }))}
                triggerClassName="w-full"
            />
        ),
        race: () => (
            <>
                <TileQuestion
                    tiles={races.map((r) => ({
                        id: r.name,
                        label: r.name,
                        image: r.icon ?? undefined,
                    }))}
                    value={basicInfo.data.race || null}
                    onPick={(name) => {
                        basicInfo.set('race', name);
                        basicInfo.set('subrace', '');
                    }}
                    label={t('q.race.title')}
                    emptyLabel={t('missing.race')}
                    moreLabel={t('more')}
                />
                {subraceOptions(race).length > 0 && (
                    <SubraceField
                        race={race}
                        value={basicInfo.data.subrace || ''}
                        onChange={(v) => basicInfo.set('subrace', v)}
                    />
                )}
            </>
        ),
        class: () =>
            classMode.enabled ? (
                <TileQuestion
                    tiles={classMode.classes.map((c) => ({
                        id: c.id,
                        label: c.name,
                        icon: c.icon ?? undefined,
                    }))}
                    value={basicInfo.data.classes?.[0]?.classId ?? null}
                    onPick={(classId) =>
                        setClasses([
                            { classId, level: basicInfo.data.level || 1 },
                        ])
                    }
                    label={t('q.class.title')}
                    emptyLabel={t('missing.class')}
                    moreLabel={t('more')}
                />
            ) : (
                <Input
                    value={basicInfo.data.class}
                    aria-label={t('q.class.title')}
                    onChange={(e) => basicInfo.set('class', e.target.value)}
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
            <CharacterBasicInfo
                basicInfo={basicInfo}
                campaignMembers={members}
                races={races}
                hide={{
                    name: true,
                    lineage: true,
                    class: !hasClasses,
                    className: true,
                    archetype: true,
                    alignment: true,
                    progression: !!Ui?.hideProgression,
                }}
                classMode={detailsClassMode}
            />
        ),
        combatScores: () => combatPart('first'),
        combatFields: () => combatPart('second'),
        personalAbility: () => (
            <CharacterAbilitiesSection campaignId={id} abilities={abilities} />
        ),
        saves: () => (
            <CharacterSkillsSection skills={skills} part="saves" bare />
        ),
        skills: () => (
            <CharacterSkillsSection
                skills={skills}
                ledger={ledger}
                part="skills"
                bare
            />
        ),
        choices: () => (
            <QuizChoicesQuestion
                campaignId={id}
                form={{ data: formData, set: setFormData }}
                classesEnabled={classMode.enabled}
                paging={{
                    page: choicesCurrent,
                    pages: choicesPages,
                    onPage: setChoicesPage,
                    onPages: setChoicesPages,
                }}
            />
        ),
    };

    const stepQuestions = visibleQuestions(quiz.step, {
        mode: quiz.mode,
        role: 'dm',
        values: formData,
    }).filter((q) => renderers[q.id]);

    const questions = stepQuestions.filter((q) =>
        quiz.screen.questions.some((sq) => sq.id === q.id)
    );

    return (
        <HudPage width="wide" className="md:py-3">
            <form id={FORM_ID} onSubmit={onSubmit} noValidate>
                <QuizShell
                    header={
                        <QuizHeader quiz={quiz} />
                    }
                    stepper={
                        <QuizStepperBar quiz={quiz} />
                    }
                    preview={
                        <HeroPreviewCard
                            preview={preview}
                            facts={[
                                system.lineage && preview.race,
                                hasClasses && preview.className,
                                !hasClasses &&
                                    (archetypeOptions.find(
                                        (o) =>
                                            o.value ===
                                            basicInfo.data.archetype
                                    )?.label ??
                                        basicInfo.data.archetype),
                                classMode.enabled && preview.background,
                            ].filter((f): f is string => f !== false && f !== undefined)}
                            portrait={basicInfo.data.avatar || undefined}
                            placeholders={{
                                name: t('q.name.title'),
                                empty: t('preview.empty'),
                                edit: t('preview.edit'),
                            }}
                            onEdit={() => setPortraitOpen(true)}
                            abilityLabel={(key) => tAbility(`${key}.short`)}
                        />
                    }
                    footer={
                        <QuizFooter
                            campaignId={id}
                            quiz={quiz}
                            revealed={revealed}
                            error={error}
                            isLoading={isLoading}
                            disabled={membersLoading}
                        />
                    }
                >
                    {questions.map((q) => (
                        <QuizQuestion
                            key={q.id}
                            index={stepQuestions.indexOf(q) + 1}
                            title={t(
                                `q.${q.id}.title` as Parameters<typeof t>[0]
                            )}
                            hint={t(
                                `q.${q.id}.hint` as Parameters<typeof t>[0]
                            )}
                            invalid={
                                revealed &&
                                quiz.missing.some((m) => m.questionId === q.id)
                            }
                        >
                            {renderers[q.id]()}
                        </QuizQuestion>
                    ))}
                </QuizShell>
            </form>
            <PortraitDialog
                open={portraitOpen}
                onOpenChange={setPortraitOpen}
                value={basicInfo.data.avatar || ''}
                onChange={(v) => basicInfo.set('avatar', v)}
                name={basicInfo.data.name}
            />
        </HudPage>
    );
}
