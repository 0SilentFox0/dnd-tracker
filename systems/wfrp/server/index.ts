import type { SystemServer } from '@/lib/server/systems/types';
import { hitModelHeroStats, hitModelUnitStats } from '@/lib/utils/battle/kit';
import { composeParts } from '@/lib/utils/rules/systems/compose';
import {
    CharacteristicsSchema,
    UnitCharacteristicsSchema,
} from '@/systems/wfrp/rules/characteristics/schema';
import { wfrpHitModel } from '@/systems/wfrp/rules/combat/hit-model';
import { WfrpItemStatsSchema } from '@/systems/wfrp/rules/equipment/stats';
import { WFRP_AI } from '@/systems/wfrp/server/ai';
import { WfrpFortuneInputSchema } from '@/systems/wfrp/server/attack-input';
import { WFRP_BATTLE_ROUTES } from '@/systems/wfrp/server/battle-routes';
import { WFRP_SERVER_GROUPS } from '@/systems/wfrp/server/groups';
import { WFRP_LEGACY_INPUT } from '@/systems/wfrp/server/legacy-input';
import { WFRP_OPERATIONS } from '@/systems/wfrp/server/operations';
import { WFRP_ROUTES } from '@/systems/wfrp/server/routes';
import { recomputeTalentStats } from '@/systems/wfrp/server/talent-stats';

const WFRP_BASE_SERVER: SystemServer = {
    schemas: {
        characteristics: CharacteristicsSchema,
        unitCharacteristics: UnitCharacteristicsSchema,
        systemStats: WfrpItemStatsSchema,
        attackInput: WfrpFortuneInputSchema,
        castInput: WfrpFortuneInputSchema,
    },
    balance: {
        heroPower: ({ built }) => ({
            stats: hitModelHeroStats(built, wfrpHitModel),
        }),
        unitStats: (base, built) =>
            hitModelUnitStats(base, built, wfrpHitModel),
    },
    characteristics: { beforeWrite: recomputeTalentStats },
    operations: WFRP_OPERATIONS,
    legacyInput: WFRP_LEGACY_INPUT,
    routes: WFRP_ROUTES,
    battle: WFRP_BATTLE_ROUTES,
    ai: WFRP_AI,
};

export const WFRP_MODULE_SERVER = composeParts(
    WFRP_BASE_SERVER,
    WFRP_SERVER_GROUPS
);
