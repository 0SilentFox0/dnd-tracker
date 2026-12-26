'use client';

import { type FormEvent, useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { useDmCharacterEditor } from './useDmCharacterEditor';
import { GOAL_DRAFT, useGoalEditor } from './useGoalEditor';

import { useCampaignScales } from '@/lib/hooks/campaigns';
import { useCharacterRoster } from '@/lib/hooks/characters/useCharacterRoster';
import { useHasKeptDrafts, useUnsavedChangesGuard } from '@/lib/hooks/common';
import type { HeroClassMode } from '@/types/characters/hero-classes';
import type { CharacterSheet } from '@/types/characters/sheet';

export function useProfileEditor({
    campaignId,
    characterId,
    classMode,
    sheet,
    onDone,
}: {
    campaignId: string;
    characterId: string;
    classMode: HeroClassMode;
    sheet: CharacterSheet;
    onDone: () => void;
}) {
    const router = useRouter();

    const editor = useDmCharacterEditor({
        campaignId,
        characterId,
        classesById: classMode.byId,
        onSaved: onDone,
    });

    const scales = useCampaignScales(campaignId);

    const goals = useGoalEditor({ campaignId, characterId, sheet });

    // a goal is stored together with the form, the other tabs have a save of their own
    const unsavedTab = useHasKeptDrafts(GOAL_DRAFT);

    const mayLeave = useUnsavedChangesGuard(
        editor.dirty || goals.dirty || unsavedTab
    );

    const cancel = async () => {
        if (await mayLeave()) onDone();
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();

        if (unsavedTab && !(await mayLeave())) return;

        if (await goals.flush()) await editor.form.actions.handleSubmit(e);
    };

    const { enabled: classesEnabled } = classMode;

    const roster = useCharacterRoster(campaignId);

    const holders = useMemo(() => {
        const map: Record<string, string> = {};

        for (const hero of roster.data ?? []) {
            if (hero.id === characterId) continue;

            for (const item of Object.values(hero.equipped))
                if (!item.gear) map[item.id] = hero.name;
        }

        return map;
    }, [roster.data, characterId]);

    const remove = async () => {
        if (await editor.dmActions.remove())
            router.push(`/campaigns/${campaignId}/dm/characters`);
    };

    const { formData, abilityScores, skills } = editor.form;

    const allClasses = formData.basicInfo.classes ?? [];

    const heroClassMode = classesEnabled && allClasses.some((e) => e.classId);

    const classLevelUp =
        classesEnabled && allClasses.length > 0
            ? {
                  character: {
                      campaignId,
                      id: characterId,
                      entries: allClasses,
                      hero: {
                          race: formData.basicInfo.race,
                          level: formData.basicInfo.level,
                          scores: abilityScores.data,
                          skills: skills.data.skills,
                      },
                  },
                  onLeveled: editor.dmActions.applyClassLevelUp,
              }
            : undefined;

    return {
        editor,
        scales,
        goals,
        submit,
        saving: editor.form.status.isLoading || goals.isPending,
        holders,
        remove,
        cancel,
        classesEnabled,
        heroClassMode,
        showChoices: heroClassMode || !!sheet.choices,
        classLevelUp,
    };
}
