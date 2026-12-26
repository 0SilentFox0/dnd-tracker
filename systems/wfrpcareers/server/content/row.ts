import type { Career } from '@prisma/client';

import { careerTierSchema } from './schema';

import { isRecord } from '@/lib/utils/common/records/is-record';
import type {
    CareerData,
    CareerTierDef,
} from '@/systems/wfrpcareers/rules/types';

/** Field by field, lists item by item: a dropped tier would move the ones after it */
function readTier(raw: unknown): CareerTierDef {
    const stored = isRecord(raw) ? raw : {};

    const entries = Object.entries(careerTierSchema.shape).flatMap(
        ([key, field]) => {
            const value = stored[key];

            const list = 'element' in field ? field.element : null;

            if (list)
                return [
                    [
                        key,
                        (Array.isArray(value) ? value : []).flatMap((item) => {
                            const parsed = list.safeParse(item);

                            return parsed.success ? [parsed.data] : [];
                        }),
                    ],
                ];

            const parsed = field.safeParse(value);

            return parsed.success && parsed.data !== undefined
                ? [[key, parsed.data]]
                : [];
        }
    );

    return { name: '', ...Object.fromEntries(entries) } as CareerTierDef;
}

export function toCareerData(row: Career): CareerData {
    const tiers = Array.isArray(row.tiers) ? row.tiers.map(readTier) : [];

    return {
        id: row.id,
        name: row.name,
        icon: row.icon,
        class: row.class,
        tiers,
    };
}
