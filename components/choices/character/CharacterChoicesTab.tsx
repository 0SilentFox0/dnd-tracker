'use client';

import { useTranslations } from 'next-intl';

import { ChoicesEditor } from '../editor/ChoicesEditor';

import { LoadingState } from '@/components/common/states';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { useChoiceRefs } from '@/lib/hooks/characters';
import { backgroundFields } from '@/lib/utils/backgrounds/selection';
import type { CharacterFormData } from '@/types/characters';
import type { ChoicesState } from '@/types/choices';

interface CharacterChoicesTabProps {
    campaignId: string;
    form: {
        data: CharacterFormData;
        set: React.Dispatch<React.SetStateAction<CharacterFormData>>;
    };
    classesEnabled: boolean;
    creation?: boolean;
    canCreateBackground?: boolean;
    paged?: { page: number; onPages: (count: number) => void };
}

export function CharacterChoicesTab({
    campaignId,
    form: { data, set },
    classesEnabled,
    creation,
    canCreateBackground,
    paged,
}: CharacterChoicesTabProps) {
    const t = useTranslations('choices');

    const refs = useChoiceRefs(campaignId, data.basicInfo.race);

    const classes = (data.basicInfo.classes ?? []).filter((e) => e.classId);

    const state: ChoicesState = {
        ...backgroundFields(data.choices ?? {}),
        raceChoices: data.choices?.raceChoices ?? {},
        feats: data.choices?.feats ?? [],
        classes,
    };

    const scores = Object.fromEntries(
        ABILITY_KEYS.map((k) => [k, data.abilityScores[k]])
    ) as Record<AbilityKey, number>;

    if (!refs.ready)
        return <LoadingState count={3} label={t('editor.loading')} />;

    return (
        <ChoicesEditor
            state={{
                data: state,
                set: (next) =>
                    set((prev) => ({
                        ...prev,
                        choices: {
                            ...backgroundFields(next),
                            raceChoices: next.raceChoices,
                            feats: next.feats,
                        },
                        basicInfo: { ...prev.basicInfo, classes: next.classes },
                    })),
            }}
            refs={refs}
            paged={paged}
            creation={
                canCreateBackground
                    ? { createBackground: { campaignId } }
                    : creation
            }
            hero={{
                level: data.basicInfo.level,
                scores,
                skills: data.skills.skills,
                classMode: classesEnabled && classes.length > 0,
            }}
        />
    );
}
