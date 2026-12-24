import { CREATION_UI } from './creation';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

/** Same order as `WFRP_GROUPS` */
export const WFRP_UI_GROUPS: readonly Addon<SystemUi>[] = [CREATION_UI];
