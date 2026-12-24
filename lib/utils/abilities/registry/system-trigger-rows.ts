import type { SystemTriggerRows } from './trigger-kit';

import {
    installedAbilityModules,
    onAbilityInstall,
} from '@/lib/utils/abilities/registry/install';
import type { SystemTriggerEvent } from '@/lib/utils/abilities/schema/system-triggers';

export const SYSTEM_TRIGGER_ROWS: Partial<
    SystemTriggerRows<SystemTriggerEvent>
> = {};

onAbilityInstall(() => {
    for (const [, m] of installedAbilityModules())
        Object.assign(SYSTEM_TRIGGER_ROWS, m.triggerRows);
});
