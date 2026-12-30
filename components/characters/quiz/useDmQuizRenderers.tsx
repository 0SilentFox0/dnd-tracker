'use client';

import { useLocale, useTranslations } from 'next-intl';

import { QuizRoleFields } from './extras/QuizRoleFields';
import { QuizNameField, QuizRaceQuestion } from './QuizIdentityTiles';
import type { QuizRenderers } from './QuizQuestionList';
import { QuizSkillsBoard } from './QuizSkillsBoard';

import { CharacterAbilitiesSection } from '@/components/characters/abilities/CharacterAbilitiesSection';
import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import { SystemFormFields } from '@/components/characters/stats/SystemFormFields';
import { SelectQuestion } from '@/components/quiz/SelectQuestion';
import { HeroStoryBoard } from '@/components/quiz/story/HeroStoryBoard';
import { ScaleStartFields } from '@/components/rules/scales/ScaleStartFields';
import { systemUiOf } from '@/components/systems';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { type DmQuiz, useArchetypeOptions } from '@/lib/hooks/characters';
import type { Locale } from '@/lib/i18n/config';
import { memberOptions } from '@/lib/utils/campaigns/member-options';
import { createRng, generateName } from '@/lib/utils/characters/generate';
import { skillCards } from '@/lib/utils/characters/skills/cards';

function QuizStats({
    dm: { campaignId, selection, form, scales },
    part,
    classArmor,
}: {
    dm: DmQuiz;
    part: 'first' | 'second';
    classArmor?: null;
}) {
    const Ui = systemUiOf(selection.key, selection.modules);

    return (
        <Ui.StatsFields
            bindings={form}
            campaignId={campaignId}
            mode="create"
            part={part}
            extraFields={
                <>
                    <SystemFormFields
                        campaignId={campaignId}
                        combatStats={form.combatStats}
                    />
                    {part === 'second' && (
                        <ScaleStartFields
                            scales={scales}
                            who="heroes"
                            characteristics={form.characteristics.data}
                            onChange={(next) =>
                                form.characteristics.update(() => next)
                            }
                        />
                    )}
                </>
            }
            classArmor={classArmor}
        />
    );
}

/** Answers of the DM quiz that need nothing but the form */
export function useDmQuizRenderers(
    dm: DmQuiz,
    classArmor?: null
): QuizRenderers {
    const { campaignId, selection, system, form, races, members } = dm;

    const t = useTranslations('characterQuiz');

    const locale = useLocale() as Locale;

    const { options: archetypes } = useArchetypeOptions(
        system.identity?.archetypes
    );

    const Ui = systemUiOf(selection.key, selection.modules);

    const PathField = Ui.hero?.ClassPathField;

    const { basicInfo, abilityScores, skills } = form;

    const { data, set } = basicInfo;

    return {
        name: ({ invalid }) => (
            <QuizNameField
                value={data.name}
                onChange={(v) => set('name', v)}
                onGenerate={() =>
                    set(
                        'name',
                        generateName(data.race, createRng(Date.now()), locale)
                    )
                }
                invalid={invalid}
            />
        ),
        story: () => <HeroStoryBoard story={dm.story} />,
        controller: () => (
            <SelectField
                id="controlledBy"
                value={data.controlledBy}
                onValueChange={(v) => set('controlledBy', v)}
                aria-label={t('q.controller.title')}
                placeholder={t('q.controller.placeholder')}
                options={memberOptions(members)}
                triggerClassName="w-full"
            />
        ),
        race: () => <QuizRaceQuestion races={races} basicInfo={basicInfo} />,
        class: () => (
            <Input
                value={data.class}
                aria-label={t('q.class.title')}
                onChange={(e) => set('class', e.target.value)}
            />
        ),
        archetype: () => (
            <SelectQuestion
                options={archetypes.map((o) => ({
                    id: o.value,
                    label: o.label,
                }))}
                value={data.archetype || ''}
                onChange={(v) => set('archetype', v)}
                placeholder={t('q.archetype.title')}
            />
        ),
        alignment: () => (
            <AlignmentGrid
                id="alignment"
                value={data.alignment || null}
                onChange={(v) => set('alignment', v ?? '')}
                allowNone
            />
        ),
        details: () => (
            <QuizRoleFields
                basicInfo={basicInfo}
                progression={!!system.progression.levels}
                PathField={dm.hasClasses ? PathField : undefined}
            />
        ),
        combatScores: () => (
            <QuizStats dm={dm} part="first" classArmor={classArmor} />
        ),
        combatFields: () => (
            <QuizStats dm={dm} part="second" classArmor={classArmor} />
        ),
        ...(!!Ui.forms?.abilityFields?.length && {
            personalAbility: () => (
                <CharacterAbilitiesSection
                    campaignId={campaignId}
                    abilities={form.abilities}
                />
            ),
        }),
        skills: () => (
            <QuizSkillsBoard
                cards={skillCards({
                    view: null,
                    scores: abilityScores.data,
                    manual: skills.data.skills,
                    skills: system.sheet?.skills ?? [],
                    saves: {
                        manual: skills.data.savingThrows,
                        fromClass: skills.classSaves,
                    },
                })}
                actions={{
                    cycleSkill: skills.handlers.toggleSkill,
                    toggleSave: skills.handlers.toggleSavingThrow,
                }}
            />
        ),
    };
}
