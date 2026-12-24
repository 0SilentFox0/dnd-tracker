'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { useCharacterRoster } from './useCharacterRoster';
import { useDmCharacterEditor } from './useDmCharacterEditor';

import { useUnsavedChangesGuard } from '@/lib/hooks/common';
import type { HeroClassMode } from '@/types/classes';

export function useProfileEditor({
    campaignId,
    characterId,
    classMode,
    hasChoices,
    onDone,
}: {
    campaignId: string;
    characterId: string;
    classMode: HeroClassMode;
    hasChoices: boolean;
    onDone: () => void;
}) {
    const router = useRouter();

    const editor = useDmCharacterEditor({
        campaignId,
        characterId,
        classesById: classMode.byId,
        onSaved: onDone,
    });

    const mayLeave = useUnsavedChangesGuard(editor.dirty);

    const cancel = async () => {
        if (await mayLeave()) onDone();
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
        holders,
        remove,
        cancel,
        classesEnabled,
        heroClassMode,
        showChoices: heroClassMode || hasChoices,
        classLevelUp,
    };
}
