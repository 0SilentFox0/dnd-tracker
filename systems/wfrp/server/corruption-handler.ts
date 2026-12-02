import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import type { CharacterGate } from '@/lib/server/characters/access';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { characteristicsJson } from '@/lib/server/characters/core/characteristics-json';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { ContentError } from '@/lib/server/content/errors';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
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

function prepare({ access, character }: CharacterGate) {
    const corruption = ruleSystemOf(access.campaign.rules).corruption;

    if (!corruption)
        throw new ContentError(WFRP_ERRORS.CORRUPTION_UNSUPPORTED, 409);

    if (character.status !== CharacterStatus.ACTIVE)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);

    return { planGrant, planUndo: planCorruptionUndo };
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

type LockedCharacter = NonNullable<
    Awaited<ReturnType<typeof lockCharacters>> extends Map<string, infer V>
        ? V
        : never
>;

function withLockedCharacter<T>(
    { access, character }: CharacterGate,
    run: (tx: Tx, locked: LockedCharacter) => Promise<T>
) {
    return prisma.$transaction(async (tx) => {
        const locked = (await lockCharacters(tx, [character.id])).get(
            character.id
        );

        if (!locked)
            throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

        await assertNotInActiveBattle(
            access.campaign.id,
            [character.id],
            WFRP_ERRORS.CORRUPTION_IN_BATTLE
        );

        return run(tx, locked);
    });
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
            characteristics: characteristicsJson({
                ...readCharacteristics(locked),
                corruption,
            }),
        },
    });
}

export async function grantCorruption(
    gate: CharacterGate,
    input: CorruptionGrantInput
): Promise<CorruptionGrantResult> {
    const { access, character } = gate;

    const corruption = prepare(gate);

    const campaignId = access.campaign.id;

    if (
        'exposure' in input &&
        editionOf(access.campaign.rules).magicModel !== 'canon5e'
    )
        throw new ContentError(WFRP_ERRORS.CORRUPTION_EXPOSURE_UNSUPPORTED, 409);

    return withLockedCharacter(gate, async (tx, locked) => {
        const grantId = randomUUID();

        const characteristics = readCharacteristics(locked);

        const at = new Date().toISOString();

        const plan =
            'exposure' in input
                ? planExposureTest({
                      characteristics,
                      ...input.exposure,
                      rng: Math.random,
                  })
                : undefined;

        const exposure =
            plan && 'exposure' in input
                ? { ...input.exposure, test: plan.test }
                : undefined;

        const points = plan
            ? plan.points
            : (input as { points: number }).points;

        if (points === 0) {
            const current = characteristics.corruption ?? EMPTY_CORRUPTION;

            const summary = {
                points: 0,
                total: current.points,
                threshold: corruptionThreshold(characteristics),
                exposure,
            };

            await writeCharacterLog(tx, [
                {
                    campaignId,
                    characterId: character.id,
                    actorUserId: access.userId,
                    kind: CharacterLogKind.CORRUPTION,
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
                kind: CharacterLogKind.CORRUPTION,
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
    });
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
                kind: CharacterLogKind.CORRUPTION,
                data: { grantId: input.grantId, undo: true },
            },
        ]);

        return { corruption: result.state };
    });
}
