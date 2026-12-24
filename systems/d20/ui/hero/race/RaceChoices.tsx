import type { RaceFormChoicesProps } from '@/components/systems/types';
import { ChoiceListEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceListEditor';

export function RaceChoices({
    campaignId,
    form: { data, set },
    onValidityChange,
}: RaceFormChoicesProps) {
    return (
        <ChoiceListEditor
            campaignId={campaignId}
            owner="race"
            value={data.choices ?? []}
            onChange={(choices) => set((prev) => ({ ...prev, choices }))}
            onValidityChange={onValidityChange}
        />
    );
}
