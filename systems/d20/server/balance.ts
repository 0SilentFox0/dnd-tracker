import type { SystemBalance } from '@/lib/server/systems/types';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { getCharacterStats } from '@/lib/utils/battle/balance';

export const D20_BALANCE: SystemBalance = {
    heroPower: ({ built, rules, progress }) => {
        const [participant] = applyBakedAuras(
            [built],
            new Set([built.basicInfo.id])
        );

        const levels = progress?.levels ?? {};

        return {
            levels,
            stats: getCharacterStats({
                participant,
                rules,
                branchLevels: levels,
                magicMainSkillIds: progress?.magicMainSkillIds ?? new Set(),
            }),
        };
    },
    edition: (rules) => rules.encounters.edition,
    unitStats: (base) => base,
};
