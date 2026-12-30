import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { advanceGameClock } from '@/lib/server/campaigns/game-clock';
import { lockCampaignRow } from '@/lib/server/campaigns/lock';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { REST_LOG_KIND } from '@/lib/server/characters/core/rest-handler';
import type { UtilityCastPlan } from '@/lib/server/characters/core/utility-cast/plan';
import { planRestBenefit } from '@/lib/server/characters/core/utility-cast/rest';
import { patchesByCharacter } from '@/lib/server/characters/core/utility-cast/targets';
import {
    commitSpellTravel,
    travelLogOf,
} from '@/lib/server/characters/core/utility-cast/travel';
import {
    lockCharacters,
    type LockedCharacter,
} from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { assertSamePayment } from '@/lib/server/characters/payment-guard';
import { ContentError, toJsonInput } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import { slotsSpentAfterCast } from '@/lib/utils/characters/resources/cast-spend';
import {
    resourcesAfterCast,
    restMagic,
    scalesAfterCast,
} from '@/lib/utils/characters/resources/magic';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { sheetDuration } from '@/lib/utils/characters/sheet-effects/duration';
import {
    readSheetEffects,
    upsertSheetEffect,
    withoutConcentrationOf,
} from '@/lib/utils/characters/sheet-effects/read';
import { isPersistedPool } from '@/lib/utils/items/pools';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';
import type { CharacterResources } from '@/types/characters/state';

/** The rows the cast writes, locked and read once */
interface LockedCast {
    /** The caster, the targets and those who still hold the caster's concentration */
    ids: string[];
    rows: Map<string, LockedCharacter>;
    /** Resources of the caster before the cast */
    current: CharacterResources;
    gameMinutes: number;
}

type Patches = Record<string, Record<string, unknown>>;

export async function commitUtilityCast(
    tx: Prisma.TransactionClient,
    plan: UtilityCastPlan
) {
    const { body, spell, sheet, targets, payment, test, arrival } = plan;

    const { access, character } = plan.gate;

    const { ids, rows } = await lockCast(tx, plan);

    const current =
        rows.get(character.id)?.resources ?? readResources(character.resources);

    const slotsSpent = slotsSpentBy(plan, current);

    const cast: LockedCast = {
        ids,
        rows,
        current,
        gameMinutes: sheet
            ? await advanceGameClock(tx, character.campaignId, 0)
            : 0,
    };

    const rest = sheet?.restBenefit
        ? restBenefitOf(plan, sheet, cast)
        : undefined;

    const resources = await writeResources(tx, plan, cast, {
        slotsSpent,
        patches: hookPatches(plan, cast),
        rest,
    });

    const sheetMinutes =
        sheet && (await writeSheetEffects(tx, plan, sheet, cast));

    const log = {
        spellId: spell.id,
        name: spell.name,
        castLevel: payment.paidLevel,
        ...(body.ritual && { ritual: true }),
        ...(slotsSpent && { spent: payment.spentKey }),
        ...(test && { test }),
        ...(arrival && { travel: travelLogOf(arrival) }),
        ...(plan.requestId && body.question && { question: body.question }),
        ...(sheetMinutes !== undefined && {
            sheetMinutes,
            targets: targets.map((t) => t.name),
        }),
    };

    await writeCharacterLog(tx, [
        {
            id: plan.logId,
            campaignId: character.campaignId,
            characterId: character.id,
            actorUserId: access.userId,
            kind: plan.requestId
                ? CharacterLogKind.DM_REQUEST
                : CharacterLogKind.SPELL_CAST,
            data: log,
        },
        // the rest the spell grants: a later switch of payment must see it
        ...(rest?.ids ?? [])
            .filter(
                (id) =>
                    !(id === character.id ? current : rows.get(id)?.resources)
                        ?.dead
            )
            .map((characterId) => ({
                campaignId: character.campaignId,
                characterId,
                actorUserId: access.userId,
                kind: REST_LOG_KIND.short,
                data: { spell: spell.name },
            })),
    ]);

    const moved =
        arrival && (await commitSpellTravel(arrival, access.userId, tx));

    return { result: { resources, log }, moved };
}

async function lockCast(
    tx: Prisma.TransactionClient,
    plan: UtilityCastPlan
): Promise<Pick<LockedCast, 'ids' | 'rows'>> {
    const { character } = plan.gate;

    const concentrating =
        plan.sheet && plan.spell.definition.concentration
            ? await tx.character.findMany({
                  where: {
                      campaignId: character.campaignId,
                      sheetEffects: {
                          array_contains: [
                              { casterId: character.id, concentration: true },
                          ],
                      },
                  },
                  select: { id: true },
              })
            : [];

    const ids = [
        ...new Set([
            character.id,
            ...(plan.sheet || plan.bodyCast
                ? plan.targets.map((t) => t.id)
                : []),
            ...concentrating.map((c) => c.id),
        ]),
    ];

    await lockCampaignRow(tx, character.campaignId, 'key-share');

    const rows = await lockCharacters(tx, [
        ...new Set([...ids, ...(plan.arrival?.ids ?? [])]),
    ]);

    await assertSamePayment(
        tx,
        character.campaignId,
        plan.gate.access.campaign.rules
    );

    await assertNotInActiveBattle(
        character.campaignId,
        [
            ...new Set([
                character.id,
                ...plan.targets.map((t) => t.id),
                ...(plan.arrival?.ids ?? []),
            ]),
        ],
        undefined,
        tx
    );

    return { ids, rows };
}

/** Undefined when nothing was paid or the campaign does not keep spent slots. */
function slotsSpentBy(
    { gate, payment: { spentKey, ...paid } }: UtilityCastPlan,
    current: CharacterResources
): Record<string, number> | undefined {
    if (!gate.access.campaign.rules.outOfCombat.persistResources || !spentKey)
        return undefined;

    const before = paid.before.spellcasting.spellSlots;

    const after = paid.after.spellcasting.spellSlots;

    const slotsSpent = slotsSpentAfterCast(
        before,
        after,
        current.slotsSpent ?? {}
    );

    if ((slotsSpent[spentKey] ?? 0) > (before[spentKey]?.max ?? 0))
        throw new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

    return slotsSpent;
}

/** A benefit that is a rest restores magic reserves by the rules of today */
function restBenefitOf(
    plan: UtilityCastPlan,
    sheet: SheetEffectSpellEffect,
    cast: LockedCast
): ReturnType<typeof planRestBenefit> {
    const benefit = planRestOf(plan, sheet, cast);

    return {
        ids: benefit.ids,
        apply: (id, resources) => {
            const target = plan.targetPeople?.get(id);

            return benefit.apply(
                id,
                target ? restMagic(resources, target) : resources
            );
        },
    };
}

const planRestOf = (
    { gate, spell, payment, targets, targetPeople }: UtilityCastPlan,
    sheet: SheetEffectSpellEffect,
    { rows, gameMinutes }: LockedCast
) =>
    planRestBenefit({
        sheet,
        rules: gate.access.campaign.rules,
        spellId: spell.id,
        steps: ruleSystemOf(gate.access.campaign.rules).magic.upcast.steps(
            spell.level,
            payment.level
        ),
        targets: targets.map((t) => ({
            id: t.id,
            maxHp: targetPeople?.get(t.id)?.combatStats.maxHp ?? 0,
            sheetEffects: readSheetEffects(
                rows.get(t.id)?.sheetEffects,
                gameMinutes
            ),
        })),
    });

/** Resource patches of the system hook; a failed test without a mishap does not reach it. */
function hookPatches(
    plan: UtilityCastPlan,
    { ids, rows, current }: LockedCast
): Patches {
    const { spell, test, targetPeople } = plan;

    const { access, character } = plan.gate;

    const { rules } = access.campaign;

    if (test && !test.success && !test.mishap) return {};

    const touched =
        plan.bodyCast && targetPeople
            ? plan.targets.flatMap(({ id }) => {
                  const participant = targetPeople.get(id);

                  return participant
                      ? [
                            {
                                participant,
                                resources:
                                    id === character.id
                                        ? current
                                        : (rows.get(id)?.resources ?? {}),
                            },
                        ]
                      : [];
              })
            : undefined;

    return patchesByCharacter(
        systemServerOf(rules).utilityCast?.({
            participant: plan.participant,
            effects: spell.definition.effects,
            sl: test?.margin ?? 0,
            resources: current,
            rules,
            mishap: !!test?.mishap,
            ...(touched && { targets: touched }),
        }),
        character.id,
        ids
    );
}

async function writeResources(
    tx: Prisma.TransactionClient,
    { gate: { access, character }, payment, spell }: UtilityCastPlan,
    { rows, current }: LockedCast,
    change: {
        slotsSpent: Record<string, number> | undefined;
        patches: Patches;
        rest: ReturnType<typeof planRestBenefit> | undefined;
    }
): Promise<CharacterResources> {
    const { slotsSpent, patches, rest } = change;

    const queued = patches[character.id];

    const spent =
        slotsSpent || queued
            ? { ...current, ...(slotsSpent && { slotsSpent }), ...queued }
            : current;

    const rested = rest ? rest.apply(character.id, spent) : spent;

    const keep = rest
        ? ruleSystemOf(access.campaign.rules).rest.benefit?.keepCastSpend
        : undefined;

    const kept = keep?.(rested, current, spent) ?? rested;

    // the reserve and health are paid after the effects, so a benefit cannot give the cost back
    const { before, after } = payment;

    const planned = readResources(character.resources);

    const { persistResources } = access.campaign.rules.outOfCombat;

    // the base's own pool is not a magic one and is spent with or without a layer
    const own = persistResources && !!ownPayOf(access.campaign.rules, spell);

    // a scale kept between battles is written even where nothing else is
    const pay = persistResources ? resourcesAfterCast : scalesAfterCast;

    const paid = (sheet: CharacterResources) => {
        if (own)
            return resourcesAfterCast(
                before,
                after,
                sheet,
                planned,
                isPersistedPool
            );

        return before.spellcasting.layer
            ? pay(before, after, sheet, planned)
            : sheet;
    };

    paid(current);

    const resources = paid(kept);

    const update = (id: string, value: CharacterResources) =>
        tx.character.update({
            where: { id },
            data: { resources: value as Prisma.InputJsonValue },
        });

    for (const id of new Set([...Object.keys(patches), ...(rest?.ids ?? [])])) {
        if (id === character.id) continue;

        const next = { ...(rows.get(id)?.resources ?? {}), ...patches[id] };

        await update(id, rest ? rest.apply(id, next) : next);
    }

    if (resources !== current) await update(character.id, resources);

    return resources;
}

/** Puts the effect on the targets and ends the caster's former concentration; returns how long it lasts. */
async function writeSheetEffects(
    tx: Prisma.TransactionClient,
    { gate: { character }, spell, participant, targets, test }: UtilityCastPlan,
    sheet: SheetEffectSpellEffect,
    { ids, rows, gameMinutes }: LockedCast
): Promise<number> {
    const { minutes } = sheetDuration(sheet, participant, test?.margin ?? 0);

    const { concentration } = spell.definition;

    for (const id of ids) {
        const stored = readSheetEffects(
            rows.get(id)?.sheetEffects,
            gameMinutes
        );

        const kept = concentration
            ? withoutConcentrationOf(stored, character.id)
            : stored;

        const list = targets.some((t) => t.id === id)
            ? upsertSheetEffect(
                  kept,
                  {
                      id: randomUUID(),
                      spellId: spell.id,
                      name: spell.name,
                      casterId: character.id,
                      casterName: character.name,
                      ...(sheet.modifiers && { modifiers: sheet.modifiers }),
                      expiresAt: gameMinutes + minutes,
                      ...(concentration && { concentration: true as const }),
                  },
                  gameMinutes
              )
            : kept;

        await tx.character.update({
            where: { id },
            data: { sheetEffects: toJsonInput(list) },
        });
    }

    return minutes;
}
