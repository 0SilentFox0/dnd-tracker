import type { Prisma } from '@prisma/client';

import { editableData } from './editable';
import type { CharacterRecord, Gate, Parsed } from './types';
import { writeCharacter } from './writer';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { lockCharacters } from '@/lib/server/characters/lock';
import { assertUnchanged } from '@/lib/server/content/assert-unchanged';
import { ContentError } from '@/lib/server/content/errors';
import { notifyCharacterOwners } from '@/lib/server/notifications/notify';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { resolveAvatarForPersistence } from '@/lib/supabase/storage/avatar-storage';
import { hideScales } from '@/lib/utils/characters/resources/scales';
import {
    levelNotificationEvents,
    spellNotificationEvents,
} from '@/lib/utils/notifications/events';
import { withOwnStarts } from '@/lib/utils/rules/scales/own-start';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    columnViewDto,
    flattenStoredColumns,
    withColumnView,
} from '@/lib/utils/rules/systems/columns/column-view';

/** These fields change by comparison with what is stored, so the row is read again under the lock */
const COMPARED_FIELDS = [
    'classes',
    'backgroundId',
    'backgroundChoices',
    'backgroundFeatPicks',
] as const satisfies readonly (keyof Parsed)[];

interface PatchInput {
    gate: Gate;
    data: Parsed;
    avatar: string | null | undefined;
}

const notFound = () => new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

async function lockedRow(
    tx: Prisma.TransactionClient,
    { character, access }: Gate,
    rereads: boolean
): Promise<{ current: CharacterRecord; characteristics: unknown }> {
    const locked = (await lockCharacters(tx, [character.id])).get(character.id);

    if (!rereads) {
        if (!locked) throw notFound();

        return { current: character, characteristics: locked.characteristics };
    }

    const fresh = await tx.character.findUnique({
        where: { id: character.id },
    });

    if (!fresh) throw notFound();

    return {
        current: withColumnView(fresh, ruleSystemOf(access.campaign.rules)),
        characteristics: fresh.characteristics,
    };
}

/** Characteristics with paid advances: the body is merged with the ledger of the row under the lock */
async function ledgerCharacteristics(
    tx: Prisma.TransactionClient,
    { gate, data }: PatchInput,
    stored: unknown
) {
    const { isDM, campaign } = gate.access;

    const reconciled = ruleSystemOf(campaign.rules).characteristics.reconcile?.(
        stored,
        data.characteristics,
        {
            isDM,
            baseline: data.systemBaseline,
        }
    );

    const beforeWrite = systemServerOf(campaign.rules).characteristics
        ?.beforeWrite;

    return reconciled !== undefined && beforeWrite
        ? beforeWrite(reconciled, {
              db: tx,
              campaignId: gate.character.campaignId,
          })
        : reconciled;
}

/** Compared with the row as the hero is read; again under the lock, and before an avatar is stored */
export async function assertHeroUnchanged(
    tx: Prisma.TransactionClient,
    id: string,
    { _base, ...data }: Parsed
) {
    const row = await tx.character.findUnique({ where: { id } });

    if (!row) throw notFound();

    assertUnchanged(
        _base,
        Object.fromEntries(
            Object.entries(data).filter(([, value]) => value !== undefined)
        ),
        {
            ...flattenStoredColumns(withOwnStarts(row)),
            knownSpells: Array.isArray(row.knownSpells) ? row.knownSpells : [],
        }
    );
}

async function applyPatch(tx: Prisma.TransactionClient, input: PatchInput) {
    const { gate, data, avatar } = input;

    const { campaign, isDM } = gate.access;

    const guardsLedger = Boolean(
        data.characteristics && ruleSystemOf(campaign.rules).advancement
    );

    const { current, characteristics: stored } = await lockedRow(
        tx,
        gate,
        guardsLedger ||
            COMPARED_FIELDS.some((field) => data[field] !== undefined)
    );

    if (data._base) await assertHeroUnchanged(tx, gate.character.id, data);

    const hero = await systemServerOf(campaign.rules).hero?.onPatch({
        campaign,
        isDM,
        data,
        current,
        db: tx,
    });

    const level = hero?.level ?? data.level ?? current.level;

    if (level > current.level && level > campaign.maxLevel)
        throw new ContentError(API_ERRORS.MAX_LEVEL_EXCEEDED, 422, undefined, {
            max: campaign.maxLevel,
        });

    return writeCharacter(tx, {
        rules: campaign.rules,
        current,
        stored,
        data,
        avatar,
        hero,
        level,
        characteristics: guardsLedger
            ? await ledgerCharacteristics(tx, input, stored)
            : undefined,
    });
}

export async function patchCore(gate: Gate, parsed: Parsed) {
    const system = ruleSystemOf(gate.access.campaign.rules);

    const stored = await prisma.character.findUnique({
        where: { id: gate.character.id },
    });

    if (!stored) throw notFound();

    gate = { ...gate, character: withColumnView(stored, system) };

    const { access, character } = gate;

    const editable = await editableData(gate, parsed);

    if ('early' in editable) return editable.early;

    const { data } = editable;

    if (data._base && data.avatar !== undefined)
        await assertHeroUnchanged(prisma, character.id, data);

    const avatar = await resolveAvatarForPersistence(data.avatar, {
        campaignId: character.campaignId,
        current: character.avatar,
    });

    if (!avatar.ok)
        throw new ContentError(avatar.message, 400, undefined, avatar.params);

    const updated = await prisma.$transaction((tx) =>
        applyPatch(tx, { gate, data, avatar: avatar.avatar })
    );

    await notifyCharacterOwners({
        campaignId: character.campaignId,
        actorUserId: access.userId,
        events: [
            ...levelNotificationEvents(
                character.id,
                character.level,
                updated.level
            ),
            ...spellNotificationEvents(
                character.id,
                character.knownSpells,
                data.knownSpells
            ),
        ],
    });

    const shown = access.isDM
        ? updated
        : hideScales(updated, access.campaign.rules);

    return columnViewDto(withOwnStarts(shown), system);
}
