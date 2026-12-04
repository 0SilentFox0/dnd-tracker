import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { prisma } from '@/lib/db';
import type { UtilityCastInput } from '@/lib/schemas/out-of-combat';
import type { CharacterGate } from '@/lib/server/characters/access';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { ContentError } from '@/lib/server/content/errors';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import { slotsSpentAfterCast } from '@/lib/utils/characters/resources/cast-spend';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';

export async function castUtilityFor(
    { access, character }: CharacterGate,
    body: UtilityCastInput
) {
    const { rules, maxLevel } = access.campaign;

    const row = await prisma.spell.findFirst({
        where: { id: body.spellId, campaignId: character.campaignId },
    });

    if (!row) throw new ContentError(API_ERRORS.OOC_CAST_UNKNOWN_SPELL, 422);

    if (!isUtilitySpell(row))
        throw new ContentError(API_ERRORS.OOC_CAST_NOT_UTILITY, 422);

    await assertNotInActiveBattle(character.campaignId, [character.id]);

    const spell = toCastableSpell(row);

    const { participant } = await buildCharacterParticipant(character, {
        maxLevel,
        rules,
    });

    if (!participant.spellcasting.knownSpells.includes(spell.id))
        throw new ContentError(API_ERRORS.OOC_CAST_UNKNOWN_SPELL, 422);

    if (body.ritual && !spell.definition.ritual)
        throw new ContentError(API_ERRORS.OOC_CAST_NOT_RITUAL, 422);

    const level = body.castLevel ?? spell.level;

    if (level < spell.level)
        throw new ContentError(API_ERRORS.SLOT_TOO_LOW, 422);

    const system = ruleSystemOf(rules).magic;

    const resource = level > 0 && !body.ritual ? system.resource : undefined;

    let afterCast = participant;

    let paidLevel = spell.level;

    if (resource) {
        const picks = resource.picksSlot(participant);

        const slotKey = picks
            ? resource.slotKeyFor(participant, level)
            : undefined;

        if (picks && !slotKey)
            throw new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

        if (picks) paidLevel = level;

        const choice = { level: spell.level, slotKey };

        if (!resource.canCast(participant, choice).ok)
            throw new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

        afterCast = resource.spend(participant, choice);
    }

    const magic = spell.definition.casting?.magic;

    const cast =
        system.tested && magic
            ? system.tested.castTest({
                  caster: participant,
                  spell,
                  magic,
                  rules,
                  rng: Math.random,
              })
            : undefined;

    const before = participant.spellcasting.spellSlots;

    const after = afterCast.spellcasting.spellSlots;

    const spentKey = Object.keys(after).find(
        (k) => (after[k]?.current ?? 0) < (before[k]?.current ?? 0)
    );

    const test = cast && {
        success: cast.success,
        margin: cast.margin,
    };

    return prisma.$transaction(async (tx) => {
        const current =
            (await lockCharacters(tx, [character.id])).get(character.id)
                ?.resources ?? readResources(character.resources);

        const persist = rules.outOfCombat.persistResources && !!spentKey;

        const slotsSpent = persist
            ? slotsSpentAfterCast(before, after, current.slotsSpent ?? {})
            : undefined;

        if (
            persist &&
            slotsSpent &&
            spentKey &&
            (slotsSpent[spentKey] ?? 0) > (before[spentKey]?.max ?? 0)
        )
            throw new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

        const resources = slotsSpent ? { ...current, slotsSpent } : current;

        if (slotsSpent)
            await tx.character.update({
                where: { id: character.id },
                data: { resources: resources as Prisma.InputJsonValue },
            });

        const data = {
            spellId: spell.id,
            name: spell.name,
            castLevel: paidLevel,
            ...(body.ritual && { ritual: true }),
            ...(persist && { spent: spentKey }),
            ...(test && { test }),
        };

        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.SPELL_CAST,
                data,
            },
        ]);

        return { resources, log: data };
    });
}
