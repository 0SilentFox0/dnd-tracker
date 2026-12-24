import { withCorruption } from '../corruption/withCorruption';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

export const CORRUPTION_UI: Addon<SystemUi> = {
    id: 'corruption',
    claims: ['StatsTab'],
    build: (prev) => ({ StatsTab: withCorruption(prev.StatsTab) }),
};
