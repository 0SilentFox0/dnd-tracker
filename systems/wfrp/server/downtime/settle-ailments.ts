import { randomUUID } from 'node:crypto';

import { settlePendingAilments } from '@/systems/wfrp/rules/downtime/pending-ailments';
import type { PendingSettler } from '@/systems/wfrp/server/extensions';

export const AILMENT_SETTLER: PendingSettler<'ailments'> = {
    key: 'ailments',
    async settle({ characteristics, pending: queue = [] }) {
        if (queue.length === 0) return { characteristics, settled: 0 };

        const downtime = characteristics.downtime ?? { ailments: [] };

        return {
            characteristics: {
                ...characteristics,
                downtime: {
                    ...downtime,
                    ailments: settlePendingAilments(
                        downtime.ailments,
                        queue,
                        randomUUID
                    ),
                },
            },
            settled: queue.length,
        };
    },
};
