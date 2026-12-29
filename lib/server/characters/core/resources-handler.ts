import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import type { ResourcesEditInput } from '@/lib/schemas/characters/out-of-combat';
import { lockCampaignRow } from '@/lib/server/campaigns/lock';
import type { CharacterGate } from '@/lib/server/characters/access';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { assertSamePayment } from '@/lib/server/characters/payment-guard';
import { ContentError } from '@/lib/server/content/errors';
import {
    restUses,
    shortRegainOf,
} from '@/lib/utils/abilities/engine/core/run/usage';
import { splitCopy } from '@/lib/utils/battle/spell/pay/keys';
import { editResources } from '@/lib/utils/characters/resources/edit';
import type { CopiesContext } from '@/lib/utils/characters/resources/magic';
import { ownerMayEdit } from '@/lib/utils/characters/resources/owner-edit';
import {
    assertPoolBody,
    poolsOf,
} from '@/lib/utils/characters/resources/pools';
import {
    hideScales,
    keptScales,
} from '@/lib/utils/characters/resources/scales';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { hasTempHp } from '@/lib/utils/rules/temp-hp';
import type { ResolvedAbility } from '@/types/abilities';
import type { AbilityPool, BattleParticipant } from '@/types/battle';

function chargeLimits(
    data:
        | {
              pools?: Record<string, AbilityPool>;
              resolvedAbilities: ResolvedAbility[];
          }
        | undefined
) {
    const abilities = (data?.resolvedAbilities ?? []).flatMap((a) =>
        a.limits?.perRest
            ? [
                  [
                      a.key,
                      {
                          max: restUses(a.limits) ?? 0,
                          rest: a.limits.perRest.rest,
                          regain: shortRegainOf(a.limits),
                      },
                  ] as const,
              ]
            : []
    );

    return { ...Object.fromEntries(abilities), ...data?.pools };
}

function slotMaxOf(built: BattleParticipant | null) {
    return Object.fromEntries(
        Object.entries(built?.spellcasting?.spellSlots ?? {}).map(([k, s]) => [
            k,
            s.max,
        ])
    );
}

async function copiesContext(
    campaignId: string,
    { spellcasting }: BattleParticipant,
    copies: Record<string, number>
): Promise<CopiesContext> {
    const ids = Object.keys(copies).map((key) => splitCopy(key).spellId);

    const spells = await prisma.spell.findMany({
        where: { campaignId, id: { in: ids } },
        select: { id: true, level: true },
    });

    return {
        capacity: spellcasting.layer?.places ?? {},
        known: spellcasting.knownSpells,
        levels: Object.fromEntries(spells.map((s) => [s.id, s.level])),
        raise: spellcasting.layer?.raise ?? false,
    };
}

export async function editResourcesFor(
    { access, character }: CharacterGate,
    body: ResourcesEditInput
) {
    const { rules, maxLevel } = access.campaign;

    const specs = poolsOf(rules);

    assertPoolBody(body.pools, specs);

    if (!access.isDM && !ownerMayEdit(body, specs))
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    const tempHp = hasTempHp(rules);

    if (
        !tempHp &&
        (body.tempHp !== undefined || body.hpChange?.kind === 'temp')
    )
        throw new ContentError(API_ERRORS.TEMP_HP_UNSUPPORTED, 400);

    // a scale has its own switch, prepared copies are a choice and not a spend
    const alwaysKept = Object.entries(body).every(
        ([key, value]) =>
            key === 'scales' || key === 'copies' || value === undefined
    );

    if (!rules.outOfCombat.persistResources && !alwaysKept)
        throw new ContentError(API_ERRORS.OOC_RESOURCES_DISABLED, 409);

    const writesMagic =
        body.charges !== undefined ||
        body.slotsSpent !== undefined ||
        body.copies !== undefined;

    const built =
        body.hp !== undefined || body.hpChange !== undefined || writesMagic
            ? (await buildCharacterParticipant(character, { maxLevel, rules }))
                  .participant
            : null;

    const maxHp = built?.combatStats.maxHp;

    const copies =
        built && body.copies
            ? await copiesContext(character.campaignId, built, body.copies)
            : undefined;

    const after = await prisma.$transaction(async (tx) => {
        // the log below needs the campaign's key share: a payment switch locks the campaign before the heroes
        if (writesMagic)
            await lockCampaignRow(tx, character.campaignId, 'key-share');

        const before =
            (await lockCharacters(tx, [character.id])).get(character.id)
                ?.resources ?? readResources(character.resources);

        if (writesMagic)
            await assertSamePayment(tx, character.campaignId, rules);

        await assertNotInActiveBattle(
            character.campaignId,
            [character.id],
            undefined,
            tx
        );

        const edited = editResources(
            before,
            body,
            maxHp,
            chargeLimits(built?.battleData),
            {
                pools: specs,
                characteristics: character.characteristics,
                tempHp,
                slotMax: slotMaxOf(built),
                scales: keptScales(rules),
                copies,
            }
        );

        await tx.character.update({
            where: { id: character.id },
            data: { resources: edited as Prisma.InputJsonValue },
        });
        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.RESOURCES_EDIT,
                data: { before, after: edited },
            },
        ]);

        return edited;
    });

    return {
        resources: access.isDM
            ? after
            : hideScales({ resources: after }, rules).resources,
    };
}
