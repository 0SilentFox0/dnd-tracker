import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import { D20_STATE, readTrueFlag } from '@/systems/d20/rules/public';

interface InspirationState {
    available?: true;
    spent?: true;
}

const flags = (available: unknown, spent: unknown): InspirationState => ({
    available: readTrueFlag(available),
    spent: readTrueFlag(spent),
});

export const INSPIRATION = participantExt(
    defineModuleExt<InspirationState>(D20_STATE, 'inspiration', {
        parse: (raw) =>
            isRecord(raw) ? flags(raw.available, raw.spent) : undefined,
        legacy: {
            fields: ['inspiration', 'inspirationSpent'],
            read: (data) => flags(data.inspiration, data.inspirationSpent),
        },
    })
);
