import { SkillsTab } from '../tabs/SkillsTab';
import type { EditorState } from './types';

import { CharacterAbilitiesSection } from '@/components/characters/abilities/CharacterAbilitiesSection';

export function PathEditTab({
    state,
    campaignId,
}: {
    state: EditorState;
    campaignId: string;
}) {
    return (
        <div className="space-y-4">
            <CharacterAbilitiesSection
                campaignId={campaignId}
                abilities={state.editor.form.abilities}
            />
            <SkillsTab manage classLevelUp={state.classLevelUp} />
        </div>
    );
}
