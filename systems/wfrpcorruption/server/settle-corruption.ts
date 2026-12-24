import type { PendingSettler } from '@/systems/wfrp/server/public';
import { GRANT_MAX } from '@/systems/wfrpcorruption/rules/constants';
import { purgeCorruption } from '@/systems/wfrpcorruption/rules/purge';
import { EMPTY_CORRUPTION } from '@/systems/wfrpcorruption/rules/types';
import { grantCorruptionIn } from '@/systems/wfrpcorruption/server/handler';

/** Gained points go through the grant with its mutation test, lost ones are simply taken off */
export const CORRUPTION_SETTLER: PendingSettler<'corruption'> = {
    key: 'corruption',
    async settle({ gate, tx, locked, characteristics, pending: delta = 0 }) {
        const current = characteristics.corruption ?? EMPTY_CORRUPTION;

        if (delta <= 0) {
            const corruption = purgeCorruption(current, -delta);

            return {
                characteristics:
                    delta < 0
                        ? { ...characteristics, corruption }
                        : characteristics,
                settled: delta,
                log: { total: corruption.points },
            };
        }

        const applied = Math.min(delta, GRANT_MAX);

        const { corruption } = await grantCorruptionIn(gate, tx, locked, {
            points: applied,
            reason: '',
        });

        return {
            characteristics: { ...characteristics, corruption },
            settled: applied,
            left: delta > applied ? delta - applied : undefined,
            log: { total: corruption.points },
        };
    },
};
