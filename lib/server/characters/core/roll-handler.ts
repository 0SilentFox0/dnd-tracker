import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import type { SheetRollInput } from '@/lib/schemas/characters/out-of-combat';
import type { CharacterGate } from '@/lib/server/characters/access';
import { loadBattleEffects } from '@/lib/server/characters/battle-effects';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { ContentError } from '@/lib/server/content/errors';
import {
    mergeResourcesAfter,
    sameStored,
} from '@/lib/utils/characters/resources/merge-after';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { rerollTokenOn } from '@/lib/utils/rules/reroll-token-on';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    readStoredColumn,
    STORED_COLUMN,
    storedColumnUpdate,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import type { SheetRollResult } from '@/types/characters/sheet-rolls';

function logData(
    result: SheetRollResult,
    inspired: boolean,
    systemLog: Record<string, unknown> | undefined
) {
    if (result.kind === 'system') return systemLog ?? {};

    if (result.kind === 'damage') {
        return {
            label: result.label,
            rolls: result.dice.map((d) => d.value),
            total: result.total,
            mode: 'normal',
            ...(result.flat && { flat: result.flat }),
            ...(result.crit && { manualCrit: true }),
        };
    }

    return {
        label: result.label,
        rolls: result.rolls,
        total: result.total,
        mode: result.mode,
        ...(result.autoFail && { autoFail: true }),
        ...(inspired && { inspiration: true }),
    };
}

async function lockOutOfBattle(
    tx: Prisma.TransactionClient,
    { id, campaignId }: { id: string; campaignId: string }
) {
    await lockCharacters(tx, [id]);
    await assertNotInActiveBattle(campaignId, [id], undefined, tx);
}

export async function rollForSheet(
    { access, character }: CharacterGate,
    body: SheetRollInput
) {
    const { rules, maxLevel } = access.campaign;

    const system = ruleSystemOf(rules);

    if (!system.sheetTest.accepts(body))
        throw new ContentError(API_ERRORS.ROLL_KIND_MISMATCH, 400);

    const inspired =
        body.kind !== 'test' && body.kind !== 'damage' && !!body.useInspiration;

    const extra =
        body.kind === 'test' && body.extra !== undefined
            ? system.sheetTest.parseExtra?.(body.extra)
            : undefined;

    if (body.kind === 'test' && body.extra !== undefined && !extra)
        throw new ContentError(API_ERRORS.ROLL_KIND_MISMATCH, 400);

    const spends =
        body.kind === 'test' ? (system.sheetTest.spends?.(extra) ?? []) : [];

    if (inspired && !rerollTokenOn(rules))
        throw new ContentError(API_ERRORS.OOC_INSPIRATION_DISABLED, 409);

    const built = await buildCharacterParticipant(character, {
        maxLevel,
        rules,
    });

    let { participant } = built;

    if (system.conditions) {
        const effects = await loadBattleEffects(
            character.campaignId,
            character.id
        );

        if (effects)
            participant = {
                ...participant,
                battleData: {
                    ...participant.battleData,
                    activeEffects: effects,
                },
            };
    }

    const {
        resourcesAfter,
        logData: systemLog,
        ...result
    } = system.sheetTest.roll({
        participant,
        character,
        body,
        extra,
        rules,
        rng: Math.random,
        inspiration: inspired,
        t: await getTranslator(await getRequestLocale()),
    });

    const before = readResources(character.resources);

    const logged = await prisma.$transaction(async (tx) => {
        if (spends.length > 0 || inspired) await lockOutOfBattle(tx, character);

        if (resourcesAfter) {
            const row = (await lockCharacters(tx, [character.id])).get(
                character.id
            );

            const now = readResources(row?.resources);

            const stale = spends.find(
                (pool) => !sameStored(now[pool], before[pool])
            );

            if (stale) return { stale };

            await tx.character.update({
                where: { id: character.id },
                data: {
                    resources: mergeResourcesAfter(
                        now,
                        resourcesAfter
                    ) as Prisma.InputJsonValue,
                },
            });
        }

        if (inspired) {
            const token = system.combat.rerollToken;

            const row = (await lockCharacters(tx, [character.id])).get(
                character.id
            );

            if (
                !row ||
                !token ||
                !readStoredColumn(
                    rules,
                    row,
                    STORED_COLUMN.inspiration,
                    'boolean'
                )
            )
                return false;

            await tx.character.update({
                where: { id: character.id },
                data: storedColumnUpdate(
                    row,
                    STORED_COLUMN.inspiration,
                    false
                ) as Prisma.CharacterUpdateInput,
            });
        }

        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind:
                    body.kind === 'save'
                        ? CharacterLogKind.SAVE
                        : body.kind === 'test'
                          ? CharacterLogKind.TEST
                          : CharacterLogKind.CHECK,
                data: logData(result, inspired, systemLog),
            },
        ]);

        return true;
    });

    if (typeof logged === 'object')
        throw new ContentError(
            system.sheetTest.staleError?.(logged.stale) ??
                API_ERRORS.ROLL_KIND_MISMATCH,
            409
        );

    if (!logged) throw new ContentError(API_ERRORS.NO_INSPIRATION, 409);

    return result;
}
