import { randomUUID } from 'node:crypto';

import { characteristicsJson } from '@/lib/server/characters/core/characteristics-json';
import {
    advanceGameClock,
    type CharacterGate,
    ContentError,
    readSheetEffects,
    sheetActiveEffects,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type {
    CorruptionGrantResult,
    CorruptionUndoResult,
} from '@/systems/wfrp/rules/corruption/api-types';
import { planExposureTest } from '@/systems/wfrp/rules/corruption/exposure';
import { planGrant } from '@/systems/wfrp/rules/corruption/plan-grant';
import { corruptionSpeciesOf } from '@/systems/wfrp/rules/corruption/species';
import { corruptionThreshold } from '@/systems/wfrp/rules/corruption/threshold';
import { EMPTY_CORRUPTION } from '@/systems/wfrp/rules/corruption/types';
import { planCorruptionUndo } from '@/systems/wfrp/rules/corruption/undo';
import { editionOf } from '@/systems/wfrp/rules/edition';
import type {
    CorruptionGrantInput,
    CorruptionUndoInput,
} from '@/systems/wfrp/server/corruption-schemas';
import {
    assertActiveCharacter,
    type LockedCharacter,
    type Tx,
    withLockedCharacter,
} from '@/systems/wfrp/server/locked-character';
import {
    loadTalentFeats,
    talentAbilitiesOf,
} from '@/systems/wfrp/server/talents';

function prepare(gate: CharacterGate) {
    const corruption = ruleSystemOf(gate.access.campaign.rules).corruption;

    if (!corruption)
        throw new ContentError(WFRP_ERRORS.CORRUPTION_UNSUPPORTED, 409);

    assertActiveCharacter(gate);

    return { planGrant, planUndo: planCorruptionUndo };
}

async function saveCorruption(
    tx: Tx,
    characterId: string,
    locked: LockedCharacter,
    corruption: ReturnType<typeof readCharacteristics>['corruption']
) {
    await tx.character.update({
        where: { id: characterId },
        data: {
            characteristics: characteristicsJson(
                keepForeign(locked.characteristics, {
                    ...readCharacteristics(locked),
                    corruption,
                })
            ),
        },
    });
}

export async function grantCorruption(
    gate: CharacterGate,
    input: CorruptionGrantInput
): Promise<CorruptionGrantResult> {
    prepare(gate);

    if (
        'exposure' in input &&
        editionOf(gate.access.campaign.rules).magicModel !== 'canon5e'
    )
        throw new ContentError(
            WFRP_ERRORS.CORRUPTION_EXPOSURE_UNSUPPORTED,
            409
        );

    return withLockedCharacter(gate, (tx, locked) =>
        grantCorruptionIn(gate, tx, locked, input)
    );
}

async function sheetEffectsOf(
    tx: Tx,
    campaignId: string,
    locked: LockedCharacter
) {
    if (!Array.isArray(locked.sheetEffects) || !locked.sheetEffects.length)
        return [];

    const gameMinutes = await advanceGameClock(tx, campaignId, 0);

    return sheetActiveEffects(
        readSheetEffects(locked.sheetEffects, gameMinutes),
        gameMinutes,
        1
    );
}

export async function grantCorruptionIn(
    gate: CharacterGate,
    tx: Tx,
    locked: LockedCharacter,
    input: CorruptionGrantInput
): Promise<CorruptionGrantResult> {
    const { access, character } = gate;

    const corruption = prepare(gate);

    const campaignId = access.campaign.id;

    const grantId = randomUUID();

    const characteristics = readCharacteristics(locked);

    const abilities = talentAbilitiesOf(
        characteristics,
        await loadTalentFeats(campaignId, [characteristics])
    );

    const at = new Date().toISOString();

    const plan =
        'exposure' in input
            ? planExposureTest({
                  characteristics,
                  rules: access.campaign.rules,
                  ...input.exposure,
                  rng: Math.random,
                  effects: await sheetEffectsOf(tx, campaignId, locked),
              })
            : undefined;

    const exposure =
        plan && 'exposure' in input
            ? { ...input.exposure, test: plan.test }
            : undefined;

    const points = plan ? plan.points : (input as { points: number }).points;

    if (points === 0) {
        const current = characteristics.corruption ?? EMPTY_CORRUPTION;

        const summary = {
            points: 0,
            total: current.points,
            threshold: corruptionThreshold(
                foldCharacteristics(characteristics, access.campaign.rules),
                abilities
            ),
            exposure,
        };

        await writeCharacterLog(tx, [
            {
                campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: 'corruption',
                data: {
                    reason: input.reason,
                    points: 0,
                    total: summary.total,
                    threshold: summary.threshold,
                    mutation: false,
                    summary,
                },
            },
        ]);

        return { corruption: current, summary };
    }

    const { state, summary } = corruption.planGrant({
        characteristics,
        rules: access.campaign.rules,
        points,
        abilities,
        reason: input.reason,
        exposure,
        rng: Math.random,
        species: corruptionSpeciesOf({ name: character.race }),
        id: grantId,
        at,
    });

    await saveCorruption(tx, character.id, locked, state);

    await writeCharacterLog(tx, [
        {
            campaignId,
            characterId: character.id,
            actorUserId: access.userId,
            kind: 'corruption',
            data: {
                grantId,
                reason: input.reason,
                points,
                total: summary.total,
                threshold: summary.threshold,
                mutation: !!summary.mutation,
                ...(summary.soulLost && { soulLost: summary.soulLost }),
                summary,
            },
        },
    ]);

    return { grantId, corruption: state, summary };
}

export async function undoCorruption(
    gate: CharacterGate,
    input: CorruptionUndoInput
): Promise<CorruptionUndoResult> {
    const { access, character } = gate;

    const corruption = prepare(gate);

    const campaignId = access.campaign.id;

    return withLockedCharacter(gate, async (tx, locked) => {
        const result = corruption.planUndo(
            readCharacteristics(locked).corruption,
            input.grantId
        );

        if (!result.ok)
            throw new ContentError(WFRP_ERRORS.CORRUPTION_STALE, 409);

        await saveCorruption(tx, character.id, locked, result.state);

        await writeCharacterLog(tx, [
            {
                campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: 'corruption',
                data: { grantId: input.grantId, undo: true },
            },
        ]);

        return { corruption: result.state };
    });
}
