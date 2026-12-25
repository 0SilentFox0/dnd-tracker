import type { EditorState, SystemUi } from './types';

import { CharacterSkillsSection } from '@/components/characters/skills/CharacterSkillsSection';
import { SystemFormFields } from '@/components/characters/stats/SystemFormFields';
import type { SheetTotal } from '@/types/character-sheet';

export function CombatEditTab({
    state,
    ui: Ui,
    levels,
    campaignId,
    armorClass,
}: {
    state: EditorState;
    ui: SystemUi;
    levels: boolean;
    campaignId: string;
    armorClass: SheetTotal | null | undefined;
}) {
    const { form } = state.editor;

    const hasClasses =
        state.classesEnabled &&
        (form.formData.basicInfo.classes ?? []).length > 0;

    return (
        <div className="space-y-6">
            <Ui.StatsFields
                bindings={form}
                campaignId={campaignId}
                mode="edit"
                extraFields={
                    <SystemFormFields
                        campaignId={campaignId}
                        combatStats={form.combatStats}
                    />
                }
                classArmor={hasClasses ? armorClass : undefined}
            />
            {levels &&
                (Ui.hero?.SkillsSection ? (
                    <Ui.hero.SkillsSection
                        campaignId={campaignId}
                        form={form}
                        classMode={state.heroClassMode}
                    />
                ) : (
                    <CharacterSkillsSection skills={form.skills} />
                ))}
        </div>
    );
}
