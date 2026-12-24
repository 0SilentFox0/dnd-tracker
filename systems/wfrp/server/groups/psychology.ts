import type { SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import { PSYCHOLOGY_BATTLE_ROUTES } from '@/systems/wfrp/server/battle/psychology-routes';

export const PSYCHOLOGY_SERVER: Addon<SystemServer> = {
    id: 'psychology',
    build: () => ({ battle: PSYCHOLOGY_BATTLE_ROUTES }),
};
