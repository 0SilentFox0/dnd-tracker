import { useState } from 'react';

import type { RulePresetId } from '@/lib/utils/rules/presets/ids';
import { moduleCatalog } from '@/lib/utils/rules/systems/catalog';

interface NewCampaignSource {
    templateId?: string | null;
    file?: unknown;
}

/** The rule system and preset a new campaign is created with */
export function useNewCampaignRules(
    selection: NewCampaignSource,
    templatesLoading: boolean,
    templateSystem: string | undefined
) {
    const [preset, setPreset] = useState<RulePresetId>();

    const defaultSystem = moduleCatalog().presets[0]?.key;

    const needsSystem = !selection.file && !selection.templateId;

    // an imported file brings its rules as they are
    const presetSystem =
        selection.file || templatesLoading
            ? undefined
            : needsSystem
              ? defaultSystem
              : templateSystem;

    return {
        preset,
        setPreset,
        presetSystem,
        payload: {
            ...(needsSystem &&
                defaultSystem && { system: { key: defaultSystem } }),
            ...(presetSystem && preset && { rulesPreset: preset }),
        },
    };
}
