'use client';

import {
    type FormEvent,
    type ReactNode,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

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
import { CharacterChoicesTab } from '@/components/choices/character/CharacterChoicesTab';
import { HudSegmented } from '@/components/hud';
import { HudPage } from '@/components/hud/page';
import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import { NameQuestion } from '@/components/quiz/NameQuestion';
import { QuizPager } from '@/components/quiz/QuizPager';
import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import { QuizScreenDots } from '@/components/quiz/QuizScreenDots';
import { QuizShell } from '@/components/quiz/QuizShell';
import { QuizStepper } from '@/components/quiz/QuizStepper';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { TileQuestion } from '@/components/quiz/TileQuestion';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useBackgrounds } from '@/lib/hooks/backgrounds';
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
    useSkillLedger,
} from '@/lib/hooks/characters';
import { useClassMode } from '@/lib/hooks/classes';
import { useNotify } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import { useCampaignSystem } from '@/lib/hooks/systems';
import type { Locale } from '@/lib/i18n/config';
import { formChoicesState } from '@/lib/utils/characters/choices/picks';
import { pruneFormChoices } from '@/lib/utils/characters/choices/prune';
import { createRng, generateName } from '@/lib/utils/characters/generate';
import { buildDefaultQuiz } from '@/lib/utils/characters/quiz/default-quiz';
import { buildHeroPreview } from '@/lib/utils/characters/quiz/preview';
import { visibleQuestions } from '@/lib/utils/characters/quiz/steps';
import { clamp } from '@/lib/utils/common/clamp';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { QuizMode } from '@/types/quiz';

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
    const router = useRouter();

    const t = useTranslations('characterQuiz');

    const tc = useTranslations('common');

    const tChoices = useTranslations('choices');

    const tAbility = useTranslations('gameTerms.abilities');

    const locale = useLocale() as Locale;

    const create = useCreateCharacter(id);

    const notify = useNotify();

    const { members } = useCampaignMembers(id);

    const { data: races = [] } = useRaces(id);

    const { data: backgrounds = [] } = useBackgrounds(id);

    const classMode = useClassMode(id);

    const { def: system, system: current } = useCampaignSystem(id, systemKey);

    const Ui = systemUiOf(current.key, current.modules);

    const classless =
        classMode.enabled &&
        !classMode.pending &&
        classMode.classes.length === 0;

    const hasClasses = statColumnsOf(system).has('classes') && !classless;

    const { options: archetypeOptions } = useArchetypeOptions();

    const refsRef = useRef<ChoiceRefsView | null>(null);

    const openSpellsRef = useRef(0);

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
        onSubmit: async (data) => {
            const created = await create.mutateAsync(
                refsRef.current?.ready
                    ? pruneFormChoices(data, refsRef.current)
                    : data
            );

            const notices = [
                ...(created.kitSkipped?.length
                    ? [
                          tChoices('kit.skipped', {
                              names: created.kitSkipped.join(', '),
                          }),
                      ]
                    : []),
                ...(openSpellsRef.current > 0
                    ? [
                          tChoices('kit.openSpells', {
                              count: openSpellsRef.current,
                          }),
                      ]
                    : []),
            ];

            if (notices.length > 0) await notify(notices.join('\n'));

            router.push(
                `/campaigns/${id}/dm/characters?type=${data.basicInfo.type}`
            );
        },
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
                archetype: statColumnsOf(system).has('archetype'),
                alignments: !!system.identity.alignments,
                combat: !!Ui,
                skills: showSkills,
                choices: raceHasChoices || heroClassMode,
                dmDetails: false,
            }),
        [system, hasClasses, Ui, showSkills, raceHasChoices, heroClassMode]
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
        background: () => (
            <SelectQuestion
                options={backgrounds.map((b) => ({ id: b.id, label: b.name }))}
                value={formData.choices?.backgroundId ?? ''}
                onChange={(backgroundId) => {
                    const picked = backgrounds.find(
                        (b) => b.id === backgroundId
                    );

                    setFormData((prev) => ({
                        ...prev,
                        basicInfo: {
                            ...prev.basicInfo,
                            background: picked?.name ?? '',
                        },
                        choices: {
                            ...prev.choices,
                            raceChoices: prev.choices?.raceChoices ?? {},
                            feats: prev.choices?.feats ?? [],
                            backgroundId,
                            backgroundChoices: {},
                            backgroundFeatPicks: {},
                        },
                    }));
                }}
                placeholder={t('q.background.title')}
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
                    class: true,
                    archetype: true,
                    alignment: true,
                    progression: !!Ui?.hideProgression,
                }}
            />
        ),
        combatScores: () => combatPart('first'),
        combatFields: () => combatPart('second'),
        scores: () => (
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
            <div className="quiz-paged">
                <QuizPager
                    page={choicesCurrent}
                    pages={choicesPages}
                    onPage={setChoicesPage}
                    labels={{
                        prev: t('back'),
                        next: t('continue'),
                        progress: t('screenProgress', {
                            current: choicesCurrent + 1,
                            total: choicesPages,
                        }),
                    }}
                />
                <div className="quiz-paged-body">
                    <CharacterChoicesTab
                        campaignId={id}
                        form={{ data: formData, set: setFormData }}
                        classesEnabled={classMode.enabled}
                        creation
                        canCreateBackground
                        paged={{
                            page: choicesCurrent,
                            onPages: setChoicesPages,
                        }}
                    />
                </div>
            </div>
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
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="quiz-title hud-sc text-2xl">
                                    {t('title')}
                                </h2>
                                <p className="quiz-subtitle text-sm text-hud-muted">
                                    {t('subtitle')}
                                </p>
                            </div>
                            <HudSegmented
                                id="quiz-mode"
                                label={t('title')}
                                value={quiz.mode}
                                onValueChange={(v) =>
                                    quiz.setMode(v as QuizMode)
                                }
                                options={[
                                    { value: 'quick', label: t('mode.quick') },
                                    {
                                        value: 'advanced',
                                        label: t('mode.advanced'),
                                    },
                                ]}
                            />
                        </div>
                    }
                    stepper={
                        <QuizStepper
                            steps={quiz.steps.map((s) => ({
                                id: s.id,
                                label: t(
                                    `step.${s.id}` as Parameters<typeof t>[0]
                                ),
                                done:
                                    quiz.progress[s.id].total > 0 &&
                                    quiz.progress[s.id].filled ===
                                        quiz.progress[s.id].total,
                            }))}
                            currentId={quiz.step.id}
                            onSelect={quiz.goTo}
                        />
                    }
                    preview={
                        <HeroPreviewCard
                            preview={preview}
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
                        <div className="space-y-2">
                            {revealed && quiz.missing.length > 0 && (
                                <p
                                    role="alert"
                                    className="text-sm text-hud-danger"
                                >
                                    {[
                                        ...new Set(
                                            quiz.missing.map(
                                                (m) => m.questionId
                                            )
                                        ),
                                    ]
                                        .map((qid) =>
                                            t(
                                                `missing.${qid}` as Parameters<
                                                    typeof t
                                                >[0]
                                            )
                                        )
                                        .join(' · ')}
                                </p>
                            )}
                            {error && (
                                <p
                                    role="alert"
                                    className="text-sm text-hud-danger"
                                >
                                    {error}
                                </p>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Button type="button" variant="outline" asChild>
                                    <Link
                                        href={`/campaigns/${id}/dm/characters`}
                                    >
                                        {tc('actions.cancel')}
                                    </Link>
                                </Button>
                                <QuizScreenDots
                                    count={quiz.screens.length}
                                    index={quiz.screenIndex}
                                    label={t('screenProgress', {
                                        current: quiz.screenIndex + 1,
                                        total: quiz.screens.length,
                                    })}
                                />
                                <div className="flex gap-2">
                                    {!quiz.isFirst && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={quiz.back}
                                        >
                                            {t('back')}
                                        </Button>
                                    )}
                                    {!quiz.isLast && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={quiz.next}
                                        >
                                            {t('continue')}
                                        </Button>
                                    )}
                                    <Button type="submit" disabled={isLoading}>
                                        {isLoading
                                            ? tc('actions.creating')
                                            : t('create')}
                                    </Button>
                                </div>
                            </div>
                        </div>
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
