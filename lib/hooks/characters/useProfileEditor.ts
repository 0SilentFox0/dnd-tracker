'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { useCharacterRoster } from './useCharacterRoster';
import { useDmCharacterEditor } from './useDmCharacterEditor';

import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useCampaignSystem } from '@/lib/hooks/systems';

export function useProfileEditor({
    campaignId,
    characterId,
    systemKey,
    hasChoices,
    onDone,
}: {
    campaignId: string;
    characterId: string;
    systemKey: string;
    hasChoices: boolean;
    onDone: () => void;
}) {
    const router = useRouter();

    const editor = useDmCharacterEditor({
        campaignId,
        characterId,
        onSaved: onDone,
    });

    const classesEnabled = !!useCampaignRules(campaignId).data?.classes.enabled;

    const { def: system, system: current } = useCampaignSystem(
        campaignId,
        systemKey
    );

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

    const heroClasses = allClasses.filter((e) => e.classId);

    const heroClassMode = classesEnabled && heroClasses.length > 0;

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
        system,
        current,
        holders,
        remove,
        classesEnabled,
        heroClasses,
        heroClassMode,
        showChoices: heroClassMode || hasChoices,
        classLevelUp,
    };
}
