import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import {
    assertNotInActiveBattle,
    type CharacterGate,
    ContentError,
    lockCharacters,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { buildCharacterParticipant } from '@/lib/server/systems/kit/hero';
import { rollDie } from '@/lib/utils/common/dice';
import { readResources } from '@/lib/utils/systems-kit/hero';
import {
    classEntriesOf,
    d20ClassTable,
} from '@/systems/d20/rules/classes/entries';
import {
    hitDicePool,
    spendHitDie,
    type SpendHitDieError,
} from '@/systems/d20/rules/rest/hit-dice';
import type { HitDieInput } from '@/systems/d20/server/operations/schemas';
import type { HitDieResult } from '@/types/characters/sheet-rolls';

const ERRORS: Record<SpendHitDieError, string> = {
    closed: API_ERRORS.SHORT_REST_CLOSED,
    dead: API_ERRORS.CHARACTER_DEAD,
    no_dice: API_ERRORS.NO_HIT_DICE,
    hp_full: API_ERRORS.HP_FULL,
};

export async function spendHitDieFor(
    { access, character }: CharacterGate,
    body: HitDieInput
): Promise<HitDieResult> {
    const { rules, maxLevel } = access.campaign;

    if (!rules.outOfCombat.persistResources)
        throw new ContentError(API_ERRORS.OOC_RESOURCES_DISABLED, 409);

    const { participant, context } = await buildCharacterParticipant(
        character,
        { maxLevel, rules }
    );

    const pool = rules.classes.enabled
        ? hitDicePool(
              classEntriesOf(
                  character.classes,
                  d20ClassTable(context.classesById ?? {})
              )
          )
        : [];

    const roll = rollDie(
        pool.find((e) => e.classId === body.classId)?.die ?? 1,
        Math.random
    );

    const result = await prisma.$transaction(async (tx) => {
        const locked = (await lockCharacters(tx, [character.id])).get(
            character.id
        );

        await assertNotInActiveBattle(
            character.campaignId,
            [character.id],
            undefined,
            tx
        );

        const spent = spendHitDie(
            locked?.resources ?? readResources(character.resources),
            {
                pool,
                classId: body.classId,
                roll,
                conMod: participant.abilities.modifiers.constitution,
                maxHp: participant.combatStats.maxHp,
            }
        );

        if (!spent.ok) return spent;

        await tx.character.update({
            where: { id: character.id },
            data: { resources: spent.resources as Prisma.InputJsonValue },
        });
        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.HIT_DIE,
                data: {
                    classId: body.classId,
                    die: spent.die,
                    roll,
                    healed: spent.healed,
                    hpBefore: spent.hpBefore,
                    hpAfter: spent.hpAfter,
                },
            },
        ]);

        return spent;
    });

    if (!result.ok) throw new ContentError(ERRORS[result.error], 409);

    return {
        die: result.die,
        roll,
        healed: result.healed,
        hpBefore: result.hpBefore,
        hpAfter: result.hpAfter,
        resources: result.resources,
    };
}
