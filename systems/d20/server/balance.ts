import { getCharacterStats } from '@/lib/server/systems/kit/battle';
import type { SystemBalance } from '@/lib/server/systems/types';
import { applyBakedAuras } from '@/lib/utils/systems-kit/abilities';

export const D20_BALANCE: SystemBalance = {
    heroPower: ({ built, rules, progress }) => {
        const [participant] = applyBakedAuras(
            [built],
            new Set([built.basicInfo.id])
        );

        return {
            stats: getCharacterStats({
                participant,
                rules,
                extraDpr: progress?.extraDpr,
            }),
        };
    },
    unitStats: (base) => base,
};
