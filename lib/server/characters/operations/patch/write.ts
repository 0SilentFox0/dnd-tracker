import type { Prisma } from '@prisma/client';

import { computeUpdate, editableData, resolveClasses } from './editable';
import type { Gate, Parsed } from './types';
import { type PatchWriteCtx, updateWriter } from './writer';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { resolveCharacterChoices } from '@/lib/server/characters/choices/resolve-choices';
import { lockCharacters } from '@/lib/server/characters/lock';
import { ContentError } from '@/lib/server/content/errors';
import { notifyCharacterOwners } from '@/lib/server/notifications/notify';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { resolveAvatarForPersistence } from '@/lib/supabase/avatar-storage';
import { mergeBackground } from '@/lib/utils/backgrounds/selection';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { keepStoredPicks } from '@/lib/utils/characters/choices/picks';
import {
    levelNotificationEvents,
    spellNotificationEvents,
} from '@/lib/utils/notifications/events';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    columnViewDto,
    withColumnView,
} from '@/lib/utils/rules/systems/column-view';

async function patchWithFresh(
    tx: Prisma.TransactionClient,
    {
        gate,
        data,
        resolved,
        computed,
        writeUpdate,
        system,
        changesBackground,
        guardsLedger,
    }: PatchWriteCtx
) {
    const { access, character } = gate;

    const { campaign, isDM } = access;

    const campaignId = character.campaignId;

    const characterId = character.id;

    await lockCharacters(tx, [characterId]);

    const fresh = await tx.character.findUnique({
        where: { id: characterId },
    });

    if (!fresh) throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

    const classes = data.classes
        ? keepStoredPicks(data.classes, fresh.classes)
        : undefined;

    const before = choicesStateOf(fresh);

    const choices = changesBackground
        ? await resolveCharacterChoices({
              db: tx,
              campaignId,
              rules: campaign.rules,
              isDM,
              character: {
                  ...withColumnView(fresh, system),
                  ...computed.abilityScores,
                  level: resolved.finalLevel,
              },
              before,
              after: {
                  ...before,
                  ...mergeBackground(before, data),
                  classes: classes ?? before.classes,
              },
          })
        : null;

    if (choices && !choices.ok) throw choices.error;

    const reconciled =
        guardsLedger && data.characteristics
            ? ruleSystemOf(campaign.rules).characteristics.reconcile?.(
                  fresh.characteristics,
                  data.characteristics,
                  { isDM, baseline: data.systemBaseline }
              )
            : undefined;

    const beforeWrite = systemServerOf(campaign.rules).characteristics
        ?.beforeWrite;

    const characteristics =
        reconciled !== undefined && beforeWrite
            ? await beforeWrite(reconciled, { db: tx, campaignId })
            : reconciled;

    return writeUpdate(
        tx,
        classes,
        choices?.ok ? choices.fields : undefined,
        characteristics,
        fresh.characteristics
    );
}

async function patchPlain(
    tx: Prisma.TransactionClient,
    { gate, resolved, writeUpdate }: PatchWriteCtx
) {
    const characterId = gate.character.id;

    const fresh = (await lockCharacters(tx, [characterId])).get(characterId);

    if (!fresh) throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

    return writeUpdate(
        tx,
        resolved.classesInput,
        undefined,
        undefined,
        fresh.characteristics
    );
}

export async function patchCore(gate: Gate, parsed: Parsed) {
    const system = ruleSystemOf(gate.access.campaign.rules);

    const stored = await prisma.character.findUnique({
        where: { id: gate.character.id },
    });

    if (!stored) throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

    gate = { ...gate, character: withColumnView(stored, system) };

    const { access, character } = gate;

    const { userId, campaign } = access;

    const campaignId = character.campaignId;

    const characterId = character.id;

    const editable = await editableData(gate, parsed);

    if ('early' in editable) return editable.early;

    const { data } = editable;

    const avatar = await resolveAvatarForPersistence(data.avatar, {
        campaignId,
        current: character.avatar,
    });

    if (!avatar.ok)
        throw new ContentError(avatar.message, 400, undefined, avatar.params);

    const resolved = await resolveClasses(campaign, character, data);

    const computedState = await computeUpdate(gate, data, resolved);

    const { computed } = computedState;

    const changesBackground =
        data.backgroundId !== undefined ||
        data.backgroundChoices !== undefined ||
        data.backgroundFeatPicks !== undefined;

    if (changesBackground) {
        await assertNotInActiveBattle(campaignId, [characterId]);
    }

    const writeUpdate = updateWriter({
        character,
        data,
        avatar: avatar.avatar,
        resolved,
        computedState,
        system,
        rules: campaign.rules,
    });

    const guardsLedger = Boolean(
        data.characteristics && ruleSystemOf(campaign.rules).advancement
    );

    const patchCtx: PatchWriteCtx = {
        gate,
        data,
        resolved,
        computed,
        writeUpdate,
        system,
        changesBackground,
        guardsLedger,
    };

    const updatedCharacter =
        data.classes || changesBackground || guardsLedger
            ? await prisma.$transaction((tx) => patchWithFresh(tx, patchCtx))
            : await prisma.$transaction((tx) => patchPlain(tx, patchCtx));

    await notifyCharacterOwners({
        campaignId,
        actorUserId: userId,
        events: [
            ...levelNotificationEvents(
                characterId,
                character.level,
                updatedCharacter.level
            ),
            ...spellNotificationEvents(
                characterId,
                character.knownSpells,
                data.knownSpells
            ),
        ],
    });

    return columnViewDto(updatedCharacter, system);
}
