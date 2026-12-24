import { CREATION_SERVER } from './creation';

import type { SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

/** Same order as `WFRP_GROUPS` */
export const WFRP_SERVER_GROUPS: readonly Addon<SystemServer>[] = [CREATION_SERVER];
