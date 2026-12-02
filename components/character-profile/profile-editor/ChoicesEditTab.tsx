import type { EditorState } from './types';

import { CharacterChoicesPanel } from '@/components/choices/character/CharacterChoicesPanel';

export function ChoicesEditTab({
    state,
    campaignId,
    characterId,
}: {
    state: EditorState;
    campaignId: string;
    characterId: string;
}) {
    const { editor, heroClasses, heroClassMode } = state;

    const { formData, abilityScores, skills } = editor.form;

    return (
        <CharacterChoicesPanel
            campaignId={campaignId}
            characterId={characterId}
            initial={{
                backgroundId: formData.choices?.backgroundId,
                backgroundChoices: formData.choices?.backgroundChoices,
                backgroundFeatPicks: formData.choices?.backgroundFeatPicks,
                raceChoices: formData.choices?.raceChoices ?? {},
                feats: formData.choices?.feats ?? [],
                classes: heroClasses,
            }}
            hero={{
                race: formData.basicInfo.race,
                level: formData.basicInfo.level,
                scores: abilityScores.data,
                skills: skills.data.skills,
                classMode: heroClassMode,
            }}
            onSaved={editor.dmActions.applyClassLevelUp}
        />
    );
}
