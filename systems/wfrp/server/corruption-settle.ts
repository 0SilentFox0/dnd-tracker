import { GRANT_MAX } from '@/systems/wfrp/rules/corruption/constants';
import { purgeCorruption } from '@/systems/wfrp/rules/corruption/purge';
import { EMPTY_CORRUPTION } from '@/systems/wfrp/rules/corruption/types';
import { grantCorruptionIn } from '@/systems/wfrp/server/corruption-handler';
import type { PendingSettler } from '@/systems/wfrp/server/extensions';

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
