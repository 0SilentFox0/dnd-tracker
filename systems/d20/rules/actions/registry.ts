import type { CoreActionKey } from './keys';

import type { CoreActionDef } from '@/lib/utils/battle/actions/types';

export const CORE_ACTION_REGISTRY: Record<CoreActionKey, CoreActionDef> = {
    dash: { cost: 'action', target: 'none' },
    disengage: { cost: 'action', target: 'none' },
    dodge: { cost: 'action', target: 'none' },
    help: { cost: 'action', target: 'enemyAdjacent' },
    freeAlly: { cost: 'action', target: 'allyAdjacent' },
    hide: { cost: 'action', target: 'none' },
    ready: { cost: 'action', target: 'none' },
    standUp: { cost: 'movement', target: 'none' },
    grapple: { cost: 'action', target: 'enemyAdjacent' },
    shove: { cost: 'action', target: 'enemyAdjacent' },
    escape: { cost: 'action', target: 'none' },
    saveAgain: { cost: 'action', target: 'none' },
    study: { cost: 'action', target: 'none' },
    breakFree: { cost: 'action', target: 'breakable' },
    stanch: { cost: 'action', target: 'stanchable' },
};
