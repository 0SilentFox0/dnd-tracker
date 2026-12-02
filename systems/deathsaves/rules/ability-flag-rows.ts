import { plain } from '@/lib/utils/abilities/registry/effects/flag-kit';
import type { SystemFlagRows } from '@/lib/utils/abilities/registry/effects/system-flag-row';

export const DEATHSAVES_FLAG_ROWS: SystemFlagRows<'deathSaveAdvantage'> = {
    deathSaveAdvantage: plain('deathSaveAdvantage'),
};
