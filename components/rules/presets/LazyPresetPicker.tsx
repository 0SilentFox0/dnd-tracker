'use client';

import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';

export const LazyPresetPicker = onDemand('rulePresets', () =>
    import('./PresetPicker').then((m) => m.PresetPicker)
);
