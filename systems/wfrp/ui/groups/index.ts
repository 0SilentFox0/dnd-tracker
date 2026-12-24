import { CAREERS_UI } from './careers';
import { CORRUPTION_UI } from './corruption';
import { CREATION_UI } from './creation';
import { DOWNTIME_UI } from './downtime';
import { MAGIC_UI } from './magic';
import { PSYCHOLOGY_UI } from './psychology';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

/** Same order as `WFRP_GROUPS` */
export const WFRP_UI_GROUPS: readonly Addon<SystemUi>[] = [
    CAREERS_UI,
    CORRUPTION_UI,
    CREATION_UI,
    DOWNTIME_UI,
    PSYCHOLOGY_UI,
    MAGIC_UI,
];
