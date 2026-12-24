import { CAREERS_SERVER } from './careers';
import { CORRUPTION_SERVER } from './corruption';
import { CREATION_SERVER } from './creation';
import { DOWNTIME_SERVER } from './downtime';
import { MAGIC_SERVER } from './magic';
import { PSYCHOLOGY_SERVER } from './psychology';

import type { SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

/** Same order as `WFRP_GROUPS` */
export const WFRP_SERVER_GROUPS: readonly Addon<SystemServer>[] = [
    CAREERS_SERVER,
    CORRUPTION_SERVER,
    CREATION_SERVER,
    DOWNTIME_SERVER,
    PSYCHOLOGY_SERVER,
    MAGIC_SERVER,
];
