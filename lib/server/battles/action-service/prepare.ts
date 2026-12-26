import { z } from 'zod';

import { isCommand } from './access';
import {
    checkBackground,
    checkCommand,
    effectKind,
    previewTargets,
} from './checks';
import { state } from './state';

import { getTranslator } from '@/lib/i18n/translate/translator';
import { battleActionInput } from '@/lib/server/assistant/actions/battle-actions';
import type {
    ActionPreview,
    AssistantCaller,
} from '@/lib/server/assistant/types';
import { assertDiceMode } from '@/lib/server/battles/dice';
import {
    assertParticipantSources,
    type ParticipantSourceRef,
    sourceIdsOf,
} from '@/lib/server/battles/record/participant-sources';
import {
    type RecordOperation,
    recordSchemas,
} from '@/lib/server/battles/record/schemas';
import { withBattleWrite } from '@/lib/server/battles/write-lock';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';
import { jsonContent } from '@/lib/utils/common/records/json';

async function prepared(
    caller: AssistantCaller,
    operation: string,
    raw: unknown
): Promise<ActionPreview> {
    const value = parseInput(battleActionInput, raw);

    const t = await getTranslator(caller.locale, 'assistant');

    assertDiceMode(value.body, value.dice);

    const current = await state(caller.actor, operation, value);

    if (isCommand(operation))
        await checkCommand(caller, operation, value, current);
    else if (operation in recordSchemas)
        parseInput(
            recordSchemas[operation as RecordOperation] as z.ZodType,
            value.body
        );

    if (['create', 'patch', 'add-participant'].includes(operation))
        await assertParticipantSources(
            caller.actor.campaignId,
            operation === 'add-participant'
                ? [
                      {
                          id: String(value.body.sourceId),
                          type: String(value.body.type),
                      },
                  ]
                : ((value.body.participants ?? []) as ParticipantSourceRef[]),
            operation === 'patch'
                ? sourceIdsOf(current.row?.participants)
                : undefined
        );

    checkBackground(value.body, current.row);

    const { targets, target } = previewTargets(
        caller.actor,
        current,
        value.body,
        t
    );

    return {
        summary: t('summary.battles', { operation }),
        targets,
        changes: [
            {
                target,
                path: operation,
                before: jsonContent({
                    version: current.version,
                    battle: current.row,
                    participants: current.loaded?.participants ?? [],
                    reserve: current.loaded?.pending ?? [],
                }),
                after: jsonContent(value),
            },
        ],
        warnings: [
            t('warnings.battleDice'),
            ...(operation === 'clear-history'
                ? [t('warnings.battleClearHistory')]
                : []),
            ...(value.dice === 'manual'
                ? [t('warnings.battleManualDice')]
                : []),
        ],
        preconditions: {
            version: current.version,
            fingerprint: current.fingerprint,
        },
        effects: [
            {
                kind: effectKind(operation, value.body),
                targets,
                description: operation,
            },
        ],
    };
}

export function prepareBattleAction(
    caller: AssistantCaller,
    operation: string,
    raw: unknown
): Promise<ActionPreview> {
    return withBattleWrite(caller.actor.campaignId, () =>
        prepared(caller, operation, raw)
    ).catch((error) => {
        if (error instanceof BattleRuleError)
            throw new ContentError(error.message, 422, undefined, error.params);

        if (error instanceof BattleAccessError)
            throw new ContentError(error.message, error.status);

        throw error;
    });
}
