import type { FeatFormChoicesProps } from '@/components/systems/types';
import { ChoiceListEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceListEditor';

export function FeatChoices({
    campaignId,
    form: { data, set },
    onValidityChange,
}: FeatFormChoicesProps) {
    return (
        <ChoiceListEditor
            campaignId={campaignId}
            owner="feat"
            value={data.choices}
            onChange={(choices) => set((prev) => ({ ...prev, choices }))}
            onValidityChange={onValidityChange}
        />
    );
}
