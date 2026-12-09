import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignRole } from '@/lib/constants/campaigns';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { prisma } from '@/lib/db';
import type { UtilityCastInput } from '@/lib/schemas/out-of-combat';
import { advanceGameClock } from '@/lib/server/campaigns/game-clock';
import type { CharacterGate } from '@/lib/server/characters/access';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { planRestBenefit } from '@/lib/server/characters/core/utility-cast-rest';
import {
    buildTargetParticipants,
    patchesByCharacter,
    resolveCastTargets,
} from '@/lib/server/characters/core/utility-cast-targets';
import {
    commitSpellTravel,
    prepareSpellTravel,
    travelLogOf,
} from '@/lib/server/characters/core/utility-cast-travel';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { ContentError, toJsonInput } from '@/lib/server/content/errors';
import { notifyPlayers } from '@/lib/server/notifications/notify';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { castMishap } from '@/lib/utils/battle/spell/cast/cast-test';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import { slotsSpentAfterCast } from '@/lib/utils/characters/resources/cast-spend';
import { keepCastPactSpend } from '@/lib/utils/characters/resources/rest-benefit';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { sheetDuration } from '@/lib/utils/characters/sheet-effects/duration';
import {
    readSheetEffects,
    upsertSheetEffect,
    withoutConcentrationOf,
} from '@/lib/utils/characters/sheet-effects/read';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import { notificationHref } from '@/lib/utils/notifications/href';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    asksDm,
    castableOutOfCombat,
    isUtilitySpell,
    sheetEffectOf,
    sheetTargetLimit,
} from '@/lib/utils/spells/model/execution';

export async function castUtilityFor(
    { access, character }: CharacterGate,
    body: UtilityCastInput
) {
    const { rules, maxLevel } = access.campaign;

    const row = await prisma.spell.findFirst({
        where: { id: body.spellId, campaignId: character.campaignId },
    });

    if (!row) throw new ContentError(API_ERRORS.OOC_CAST_UNKNOWN_SPELL, 422);

    if (!castableOutOfCombat(row))
        throw new ContentError(API_ERRORS.OOC_CAST_NOT_UTILITY, 422);

    const spell = toCastableSpell(row);

    const utility = isUtilitySpell(row);

    const sheet = utility ? sheetEffectOf(spell.definition) : undefined;

    const hookKinds = systemServerOf(rules).utilityCastKinds;

    const bodyCast =
        !!systemServerOf(rules).utilityCast &&
        !!hookKinds &&
        spell.definition.effects.some((e) => hookKinds.includes(e.kind));

    const targets = sheet || bodyCast
        ? await resolveCastTargets(
              { access, character },
              body.targetCharacterIds,
              sheetTargetLimit(spell.definition.targeting),
              spell.definition.targeting.kind === 'self'
          )
        : [];

    await assertNotInActiveBattle(character.campaignId, [
        ...new Set([character.id, ...targets.map((t) => t.id)]),
    ]);

    const travel = await prepareSpellTravel(
        { access, character },
        spell.definition,
        body.travel
    );

    const { participant } = await buildCharacterParticipant(character, {
        maxLevel,
        rules,
    });

    if (!participant.spellcasting.knownSpells.includes(spell.id))
        throw new ContentError(API_ERRORS.OOC_CAST_UNKNOWN_SPELL, 422);

    const targetPeople =
        bodyCast || sheet?.restBenefit
            ? await buildTargetParticipants(targets, participant, {
                  maxLevel,
                  rules,
              })
            : undefined;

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
        ...(castMishap(cast) !== null && { mishap: true as const }),
    };

    const requestId =
        utility && asksDm(spell.definition) && (!test || test.success)
            ? randomUUID()
            : undefined;

    const applySheet = !!sheet && (!test || test.success);

    const applyTravel = !!travel && (!test || test.success);

    const logId = requestId ?? randomUUID();

    const committed = await prisma.$transaction(async (tx) => {
        const concentrating =
            applySheet && spell.definition.concentration
                ? await tx.character.findMany({
                      where: {
                          campaignId: character.campaignId,
                          sheetEffects: {
                              array_contains: [
                                  {
                                      casterId: character.id,
                                      concentration: true,
                                  },
                              ],
                          },
                      },
                      select: { id: true },
                  })
                : [];

        const lockIds = [
            ...new Set([
                character.id,
                ...(applySheet || bodyCast ? targets.map((t) => t.id) : []),
                ...concentrating.map((c) => c.id),
            ]),
        ];

        const locked = await lockCharacters(tx, lockIds);

        const current =
            locked.get(character.id)?.resources ??
            readResources(character.resources);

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

        const gameMinutes = applySheet
            ? await advanceGameClock(tx, character.campaignId, 0)
            : 0;

        const rest =
            applySheet && sheet?.restBenefit
                ? planRestBenefit({
                      sheet,
                      spellId: spell.id,
                      steps: ruleSystemOf(rules).magic.upcast.steps(
                          spell.level,
                          level
                      ),
                      targets: targets.map((t) => ({
                          id: t.id,
                          maxHp:
                              targetPeople?.get(t.id)?.combatStats.maxHp ?? 0,
                          sheetEffects: readSheetEffects(
                              locked.get(t.id)?.sheetEffects,
                              gameMinutes
                          ),
                      })),
                  })
                : undefined;

        const patches = patchesByCharacter(
            !test || test.success || test.mishap
                ? systemServerOf(rules).utilityCast?.({
                      participant,
                      effects: spell.definition.effects,
                      sl: cast?.margin ?? 0,
                      resources: current,
                      rules,
                      mishap: !!test?.mishap,
                      ...(bodyCast && targetPeople && {
                          targets: targets.flatMap((t) => {
                              const p = targetPeople.get(t.id);

                              return p
                                  ? [
                                        {
                                            participant: p,
                                            resources:
                                                t.id === character.id
                                                    ? current
                                                    : (locked.get(t.id)?.resources ?? {}),
                                        },
                                    ]
                                  : [];
                          }),
                      }),
                  })
                : undefined,
            character.id,
            lockIds
        );

        const queued = patches[character.id];

        const spentResources =
            slotsSpent || queued
                ? { ...current, ...(slotsSpent && { slotsSpent }), ...queued }
                : current;

        const resources = rest
            ? keepCastPactSpend(
                  rest.apply(character.id, spentResources),
                  current,
                  spentResources
              )
            : spentResources;

        for (const id of new Set([
            ...Object.keys(patches),
            ...(rest?.ids ?? []),
        ])) {
            if (id === character.id) continue;

            const next = {
                ...(locked.get(id)?.resources ?? {}),
                ...patches[id],
            };

            await tx.character.update({
                where: { id },
                data: {
                    resources: (rest
                        ? rest.apply(id, next)
                        : next) as Prisma.InputJsonValue,
                },
            });
        }

        if (resources !== current)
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
            ...(applyTravel && travel && { travel: travelLogOf(travel) }),
            ...(requestId && body.question && { question: body.question }),
        };

        if (sheet && applySheet) {
            const { minutes: sheetMinutes } = sheetDuration(
                sheet,
                participant,
                cast?.margin ?? 0
            );

            for (const id of lockIds) {
                const target = targets.find((t) => t.id === id);

                let list = readSheetEffects(
                    locked.get(id)?.sheetEffects,
                    gameMinutes
                );

                if (spell.definition.concentration)
                    list = withoutConcentrationOf(list, character.id);

                if (target) {
                    const entry: SheetEffectEntry = {
                        id: randomUUID(),
                        spellId: spell.id,
                        name: spell.name,
                        casterId: character.id,
                        casterName: character.name,
                        ...(sheet.modifiers && { modifiers: sheet.modifiers }),
                        expiresAt: gameMinutes + sheetMinutes,
                        ...(spell.definition.concentration && {
                            concentration: true as const,
                        }),
                    };

                    list = upsertSheetEffect(list, entry, gameMinutes);
                }

                await tx.character.update({
                    where: { id },
                    data: {
                        sheetEffects: toJsonInput(list),
                    },
                });
            }

            Object.assign(data, {
                sheetMinutes,
                targets: targets.map((t) => t.name),
            });
        }

        await writeCharacterLog(tx, [
            {
                id: logId,
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: requestId
                    ? CharacterLogKind.DM_REQUEST
                    : CharacterLogKind.SPELL_CAST,
                data,
            },
        ]);

        return { resources, log: data, previous: current };
    });

    const { previous, ...result } = committed;

    if (applyTravel && travel) {
        try {
            await commitSpellTravel(travel, access.userId);
        } catch (err) {
            await prisma.$transaction(async (tx) => {
                if (result.resources !== previous)
                    await tx.character.update({
                        where: { id: character.id },
                        data: { resources: previous as Prisma.InputJsonValue },
                    });

                await tx.characterLog.deleteMany({ where: { id: logId } });
            });

            throw err;
        }
    }

    if (requestId) {
        const userIds = access.campaign.members
            .filter(
                (m) => m.role === CampaignRole.DM && m.userId !== access.userId
            )
            .map((m) => m.userId);

        if (userIds.length)
            await notifyPlayers({
                campaignId: character.campaignId,
                userIds,
                items: [
                    {
                        type: 'dmRequest',
                        refId: requestId,
                        href: notificationHref(
                            character.campaignId,
                            'dmRequest',
                            requestId
                        ),
                    },
                ],
            });
    }

    return result;
}
