import { state } from './state';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { type Translator } from '@/lib/i18n/translate/translator';
import {
    type BattleActionInput,
    HUMAN_BATTLE_ACTIONS,
} from '@/lib/server/assistant/actions/battle-actions';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import {
    schemaDiceInput,
    validateAttackPreview,
} from '@/lib/server/battles/dice';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { requireBattleId } from '@/lib/server/battles/record/service';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { guardBattleContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';
import { ownHandler } from '@/lib/utils/common/own-handler';

type Body = Record<string, unknown>;
type CommandCheck = (
    caller: AssistantCaller,
    ctx: Parameters<typeof validateAttackPreview>[0],
    parsed: Body
) => void | Promise<void>;

const COMMAND_CHECKS: Record<string, CommandCheck> = {
    attack: (_caller, ctx, parsed) => validateAttackPreview(ctx, parsed),
    spell: async (caller, _ctx, parsed) => {
        const spell = await prisma.spell.findFirst({
            where: {
                id: String(parsed.spellId),
                campaignId: caller.actor.campaignId,
            },
        });

        if (!spell || spell.campaignId !== caller.actor.campaignId)
            throw new ContentError(API_ERRORS.BATTLE_SPELL_NOT_FOUND, 404);

        if (spell.executionMode === 'manual' && !parsed.cancelCasting)
            throw new ContentError(
                API_ERRORS.BATTLE_SPELL_CONFIGURE_OR_MANUAL,
                422
            );
    },
};

const TARGET_ID_KEYS = [
    'attackerId',
    'casterId',
    'participantId',
    'targetId',
    'targetParticipantId',
] as const;

const idsOf = (body: Body) => [
    ...TARGET_ID_KEYS.map((key) => body[key]),
    ...(Array.isArray(body.targetParticipantIds)
        ? body.targetParticipantIds
        : []),
    ...(Array.isArray(body.targetIds) ? body.targetIds : []),
];

export async function checkCommand(
    caller: AssistantCaller,
    operation: string,
    value: BattleActionInput,
    current: Awaited<ReturnType<typeof state>>
) {
    if (!current.loaded)
        throw new ContentError(API_ERRORS.BATTLE_NOT_FOUND, 404);

    const params = {
        id: caller.actor.campaignId,
        battleId: requireBattleId(value.battleId),
        ...(typeof value.body.participantId === 'string' && {
            participantId: value.body.participantId,
        }),
    };

    const definition = {
        ...(await getBattleOperation(operation, params)),
        params,
        operation,
    };

    // Access check precedes schema errors.
    const body = schemaDiceInput(
        operation,
        value.body,
        value.dice === 'server'
    );

    const { ctx } = guardBattleContext(
        caller.actor.userId,
        current.loaded,
        body,
        current.version,
        definition
    );

    const parsed = definition.schema
        ? (parseInput(definition.schema, body) as Body)
        : body;

    for (const id of idsOf(parsed)) {
        if (
            typeof id === 'string' &&
            ![...ctx.participants, ...ctx.pending].some(
                (p) => p.basicInfo.id === id
            )
        )
            throw new ContentError(
                API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
                404
            );
    }

    await ownHandler(COMMAND_CHECKS, operation)?.(caller, ctx, parsed);
}

export function checkBackground(
    body: Body,
    row: Awaited<ReturnType<typeof state>>['row']
) {
    const background = (body.map as { background?: string | null } | undefined)
        ?.background;

    const stored = row?.map as { background?: string } | null;

    if (
        background &&
        background !== stored?.background &&
        !/^\/battle-maps\/[\w.-]+\.(webp|jpg|png)$/.test(background) &&
        !isHostedOnProjectStorage(background)
    )
        throw new ContentError(
            API_ERRORS.BATTLE_BACKGROUND_UPLOAD_IN_EDITOR,
            400
        );
}

export function previewTargets(
    actor: Actor,
    current: Awaited<ReturnType<typeof state>>,
    body: Body,
    t: Translator
) {
    const targets = current.rows.map((row) => ({
        domain: 'battles',
        id: row.id,
        name: row.name,
    }));

    const selectedIds = new Set(idsOf(body));

    for (const participant of [
        ...(current.loaded?.participants ?? []),
        ...(current.loaded?.pending ?? []),
    ])
        if (selectedIds.has(participant.basicInfo.id))
            targets.push({
                domain: 'battle-participants',
                id: participant.basicInfo.id,
                name: participant.basicInfo.name,
            });

    return {
        targets,
        target: targets[0] ?? {
            domain: 'battles',
            id: actor.campaignId,
            name: t('results.newBattle'),
        },
    };
}

export function effectKind(operation: string, body: Body) {
    const deletion =
        ['delete', 'clear-history'].includes(operation) ||
        (operation === 'participants.patch' && body.removeFromBattle === true);

    const erasure =
        (operation === 'maze' && body.op === 'generate') ||
        (operation === 'patch' &&
            (body.participants !== undefined || body.map !== undefined));

    if (operation === 'unit-control') return 'change-access';

    if (HUMAN_BATTLE_ACTIONS.has(operation) || deletion || erasure)
        return deletion ? 'delete' : 'erase-progress';

    return operation === 'create' ? 'create' : 'update';
}
