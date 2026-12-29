import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import {
    assertNotInActiveBattle,
    assertSamePayment,
    type CharacterGate,
    ContentError,
    lockCampaignRow,
    lockCharacters,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { buildCharacterParticipant } from '@/lib/server/systems/kit/hero';
import { readResources } from '@/lib/utils/systems-kit/hero';
import {
    applyArcaneRecovery,
    type ArcaneRecoveryFailure,
    type ArcaneRecoveryOffer,
    arcaneRecoveryOffer,
} from '@/systems/d20/rules/rest/arcane-recovery';
import { pickedLevels } from '@/systems/d20/rules/rest/picked-levels';
import type { ArcaneRecoveryInput } from '@/systems/d20/server/operations/schemas';
import type { CharacterResources } from '@/types/characters/state';

const ERRORS: Record<ArcaneRecoveryFailure, string> = {
    used: API_ERRORS.ARCANE_RECOVERY_USED,
    empty: API_ERRORS.ARCANE_RECOVERY_INVALID,
    level: API_ERRORS.ARCANE_RECOVERY_INVALID,
    notSpent: API_ERRORS.ARCANE_RECOVERY_INVALID,
    budget: API_ERRORS.ARCANE_RECOVERY_INVALID,
};

/** What the journal names besides slots; the names are the ones of the day of the rest */
function cameBack(
    offer: ArcaneRecoveryOffer,
    picks: ArcaneRecoveryInput['picks'],
    manaName: string | undefined
) {
    if (offer.mana !== undefined)
        return { mana: offer.mana, ...(manaName && { pool: manaName }) };

    const copies = offer.copies?.flatMap(({ key, spell }) =>
        picks[key] && spell ? [`${spell} ×${picks[key]}`] : []
    );

    return copies?.length ? { copies: copies.join(', ') } : {};
}

export async function arcaneRecoveryFor(
    { access, character }: CharacterGate,
    body: ArcaneRecoveryInput
): Promise<{ resources: CharacterResources }> {
    const { rules, maxLevel } = access.campaign;

    if (!rules.outOfCombat.persistResources)
        throw new ContentError(API_ERRORS.OOC_RESOURCES_DISABLED, 409);

    const { participant } = await buildCharacterParticipant(character, {
        maxLevel,
        rules,
    });

    const result = await prisma.$transaction(async (tx) => {
        await lockCampaignRow(tx, character.campaignId, 'key-share');

        const current =
            (await lockCharacters(tx, [character.id])).get(character.id)
                ?.resources ?? readResources(character.resources);

        await assertSamePayment(tx, character.campaignId, rules);

        await assertNotInActiveBattle(
            character.campaignId,
            [character.id],
            undefined,
            tx
        );

        if (current.dead)
            throw new ContentError(API_ERRORS.CHARACTER_DEAD, 409);

        if (!current.shortRestOpen)
            throw new ContentError(API_ERRORS.SHORT_REST_CLOSED, 409);

        const offer = arcaneRecoveryOffer(participant, current);

        if (!offer)
            throw new ContentError(API_ERRORS.ARCANE_RECOVERY_UNAVAILABLE, 409);

        const applied = applyArcaneRecovery(current, offer, body.picks);

        if (!applied.ok) return applied;

        await tx.character.update({
            where: { id: character.id },
            data: { resources: applied.resources as Prisma.InputJsonValue },
        });
        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.ARCANE_RECOVERY,
                data: {
                    picks: body.picks,
                    // mana has no levels to pick: the whole budget is spent
                    levels:
                        offer.mana === undefined
                            ? pickedLevels(body.picks)
                            : offer.budget,
                    ...cameBack(offer, body.picks, rules.magicLayers?.mana.name),
                },
            },
        ]);

        return applied;
    });

    if (!result.ok)
        throw new ContentError(
            ERRORS[result.reason],
            result.reason === 'used' ? 409 : 400
        );

    return { resources: result.resources };
}
