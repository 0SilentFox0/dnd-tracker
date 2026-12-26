import type { Dispatch, SetStateAction } from 'react';

import type { FeatFormChoicesProps } from '@/components/systems/types';
import type { FeatFormData } from '@/systems/d20/types/choices';
import { ChoiceListEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceListEditor';

export function FeatChoices({
    campaignId,
    form,
    onValidityChange,
}: FeatFormChoicesProps) {
    const data = form.data as FeatFormData;

    const set = form.set as Dispatch<SetStateAction<FeatFormData>>;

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
