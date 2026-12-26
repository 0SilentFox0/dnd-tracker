import type { SweepProfile } from './types';

import { addReadyScale } from '@/lib/utils/rules/scales/ready/section';
import { parseRules } from '@/lib/utils/rules/schema';

export const SRD_COURAGE_PROFILE: SweepProfile = {
    key: 'srd-5.2+courage',
    template: 'srd-5.2',
    judge: 'client',
    source: { kind: 'template', importIfMissing: false },
    // the check fires inside the sweep rounds (call() answers it); the other modes are covered by the plain srd-5.2 profile
    modes: ['sweep'],
    maxBattles: 6,
    unitsPerBattle: 6,
    heroCount: 4,
    heroLevel: 5,
    rules: {
        modules: [
            'deathsaves',
            'inspiration',
            'lair',
            'offhand',
            'opportunity',
        ],
        patch: addReadyScale(
            parseRules({ system: { key: 'dnd5e' } }),
            'courage'
        ),
    },
    heroMorale: 2,
};
