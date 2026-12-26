import type { SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { PSYCHOLOGY_BATTLE_ROUTES } from '@/systems/wfrppsychology/server/battle-routes';

export const WFRPPSYCHOLOGY_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    battle: PSYCHOLOGY_BATTLE_ROUTES,
}));
