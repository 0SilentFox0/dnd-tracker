import { ChoicesBodySchema } from '../../rules/choices/schema';
import { saveCharacterChoices } from './handlers/choices-handler';

import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';

export const choicesOperation = defineCharacterOperation({
    name: 'choices',
    action: 'save character choices',
    schema: ChoicesBodySchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    run: saveCharacterChoices,
});
