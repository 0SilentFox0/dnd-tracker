import type { EditorState, SystemUi } from './types';

import { CharacterSkillsSection } from '@/components/characters/skills/CharacterSkillsSection';
import { SystemFormFields } from '@/components/characters/stats/SystemFormFields';
import { ScaleStartFields } from '@/components/rules/scales/ScaleStartFields';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type { SheetTotal } from '@/types/characters/sheet';

export function CombatEditTab({
    state,
    system: { ui: Ui, def },
    campaignId,
    armorClass,
    scales,
}: {
    state: EditorState;
    system: { ui: SystemUi; def: RuleSystemDefinition };
    campaignId: string;
    armorClass: SheetTotal | null | undefined;
    scales: readonly Scale[];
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
            <ScaleStartFields
                scales={scales}
                who="heroes"
                characteristics={form.characteristics.data}
                onChange={(next) => form.characteristics.update(() => next)}
            />
            {def.progression.levels &&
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
