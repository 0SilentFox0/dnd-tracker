import { useMemo } from 'react';

import type { EditorState, SystemUi } from './types';

import { CharacterSkillsSection } from '@/components/characters/skills/CharacterSkillsSection';
import { SystemFormFields } from '@/components/characters/stats/SystemFormFields';
import { useChoiceRefs, useSkillLedger } from '@/systems/d20/hooks/hero';
import { formChoicesState } from '@/lib/utils/characters/choices/picks';
import type { SheetTotal } from '@/types/characters';

export function CombatEditTab({
    state,
    ui: Ui,
    campaignId,
    armorClass,
}: {
    state: EditorState;
    ui: SystemUi;
    campaignId: string;
    armorClass: SheetTotal | null | undefined;
}) {
    const { form } = state.editor;

    const { formData, abilityScores, skills } = form;

    const showLedger = !Ui.hideProgression;

    const refs = useChoiceRefs(campaignId, formData.basicInfo.race, {
        enabled: showLedger,
    });

    const { choices } = formData;

    const { classes } = formData.basicInfo;

    const choicesState = useMemo(
        () => formChoicesState({ choices, basicInfo: { classes } }),
        [choices, classes]
    );

    const ledger = useSkillLedger({
        enabled: showLedger,
        campaignId,
        refs,
        state: choicesState,
        classMode: state.heroClassMode,
        level: formData.basicInfo.level,
        scores: abilityScores.data,
        manual: skills.data.skills,
        setSkillLevel: skills.handlers.setSkillLevel,
    });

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
            {showLedger && (
                <CharacterSkillsSection skills={form.skills} ledger={ledger} />
            )}
        </div>
    );
}
