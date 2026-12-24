import {
    campaignGate,
    defineCharacterOperation,
} from '@/lib/server/systems/kit';
import { undoPeriod } from '@/systems/wfrpdowntime/server/handler';
import { downtimePeriodUndoSchema } from '@/systems/wfrpdowntime/server/schemas';

export const downtimePeriodUndoOperation = defineCharacterOperation({
    name: 'downtime.period.undo',
    action: 'undo downtime period',
    schema: downtimePeriodUndoSchema,
    gate: campaignGate,
    run: undoPeriod,
});
