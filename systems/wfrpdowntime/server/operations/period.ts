import {
    campaignGate,
    defineCharacterOperation,
} from '@/lib/server/systems/kit';
import { passPeriod } from '@/systems/wfrpdowntime/server/handler';
import { downtimePeriodSchema } from '@/systems/wfrpdowntime/server/schemas';

export const downtimePeriodOperation = defineCharacterOperation({
    name: 'downtime.period',
    action: 'pass downtime period',
    schema: downtimePeriodSchema,
    gate: campaignGate,
    run: passPeriod,
});
