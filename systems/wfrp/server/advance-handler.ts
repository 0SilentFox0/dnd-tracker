import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { CharacterStatus } from '@/lib/constants/characters';
import { characteristicsJson } from '@/lib/server/characters/core/characteristics-json';
import {
    type CharacterGate,
    ContentError,
    lockCharacters,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { readSpellLists } from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import {
    advancementFor,
    availableXp,
    planPurchase,
    planUndo,
    purchaseModsOf,
} from '@/systems/wfrp/rules/advancement';
import type { PurchaseError } from '@/systems/wfrp/rules/advancement/plan';
import type { SpellPurchaseCtx } from '@/systems/wfrp/rules/advancement/spell-purchase';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import type {
    Characteristics,
    LedgerEntry,
} from '@/systems/wfrp/rules/characteristics/keys';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { editionOf } from '@/systems/wfrp/rules/edition';
import {
    type SpellPick,
    spellPicksOf,
} from '@/systems/wfrp/rules/magic/spell-picks';
import { toCareerData } from '@/systems/wfrp/server/careers/row';
import type { AdvanceInput } from '@/systems/wfrp/server/progression-schemas';
import {
    loadFeatsById,
    withStoredTalentStats,
} from '@/systems/wfrp/server/talent-stats';

export type AdvanceResult = {
    characteristics: Characteristics;
    experience: number;
    available: number;
    entry: LedgerEntry;
    /** Present when the change touched the known spells (a spell bought or undone) */
    knownSpells?: string[];
};

const PURCHASE_ERRORS: Record<PurchaseError, [string, number]> = {
    INSUFFICIENT_XP: [WFRP_ERRORS.ADVANCE_INSUFFICIENT_XP, 409],
    AT_LIMIT: [WFRP_ERRORS.ADVANCE_AT_LIMIT, 409],
    MAX_RANK: [WFRP_ERRORS.ADVANCE_MAX_RANK, 409],
    UNKNOWN_KEY: [WFRP_ERRORS.ADVANCE_UNKNOWN, 400],
    UNKNOWN_TALENT: [WFRP_ERRORS.ADVANCE_UNKNOWN, 400],
    TALENT_NO_COST: [WFRP_ERRORS.ADVANCE_UNKNOWN, 400],
    ADVANCE_OUT_OF_CAREER: [WFRP_ERRORS.ADVANCE_OUT_OF_CAREER, 409],
    EXCLUDED: [WFRP_ERRORS.ADVANCE_EXCLUDED, 409],
    FREE_PICK: [WFRP_ERRORS.ADVANCE_SPELL_FREE, 409],
};

const UNDO_ERRORS = {
    LEDGER_EMPTY: WFRP_ERRORS.ADVANCE_LEDGER_EMPTY,
    LEDGER_STALE: WFRP_ERRORS.ADVANCE_LEDGER_STALE,
} as const;

/** Read inside the transaction that holds the row lock, so the list cannot move under the purchase */
async function loadKnownSpells(
    tx: Prisma.TransactionClient,
    characterId: string
): Promise<string[]> {
    const row = await tx.character.findUnique({
        where: { id: characterId },
        select: { knownSpells: true },
    });

    const list = row?.knownSpells;

    return Array.isArray(list) ? list.map(String) : [];
}

async function loadSpellCtx(
    tx: Prisma.TransactionClient,
    input: {
        campaignId: string;
        known: string[];
        key: string;
        picks: SpellPick[];
    }
): Promise<SpellPurchaseCtx> {
    const rows = await tx.spell.findMany({
        where: {
            campaignId: input.campaignId,
            id: { in: [...input.known, input.key] },
        },
        select: { id: true, lists: true },
    });

    return {
        picks: input.picks,
        known: input.known,
        lists: Object.fromEntries(
            rows.map((r) => [r.id, readSpellLists(r.lists)])
        ),
    };
}

function advancementOf({ access, character }: CharacterGate) {
    const advancement = ruleSystemOf(access.campaign.rules).advancement;

    if (!advancement)
        throw new ContentError(WFRP_ERRORS.ADVANCE_NOT_SUPPORTED, 409);

    if (character.status !== CharacterStatus.ACTIVE)
        throw new ContentError(API_ERRORS.XP_CHARACTERS_INVALID, 400);

    return { planPurchase, planUndo, availableXp };
}

export async function advanceCharacter(
    gate: CharacterGate,
    input: AdvanceInput
): Promise<AdvanceResult> {
    const { access, character } = gate;

    const advancement = advancementOf(gate);

    return prisma.$transaction(async (tx) => {
        const locked = (await lockCharacters(tx, [character.id])).get(
            character.id
        );

        if (!locked)
            throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

        const feat =
            input.kind === 'talent'
                ? await tx.feat.findFirst({
                      where: {
                          id: input.key,
                          campaignId: character.campaignId,
                      },
                      select: {
                          id: true,
                          xpCost: true,
                          maxRank: true,
                          abilities: true,
                      },
                  })
                : null;

        const owned = readCharacteristics(locked);

        const talentFeats = await loadFeatsById(
            tx,
            character.campaignId,
            Object.keys(owned.talents)
        );

        const mods = purchaseModsOf(
            owned.talents,
            talentFeats,
            owned.skillAdvances
        );

        const known =
            input.kind === 'spell'
                ? await loadKnownSpells(tx, character.id)
                : [];

        const spell =
            input.kind === 'spell'
                ? await loadSpellCtx(tx, {
                      campaignId: character.campaignId,
                      known,
                      key: input.key,
                      picks: spellPicksOf(owned.talents, talentFeats),
                  })
                : undefined;

        const state = owned.career;

        const row = state
            ? await tx.career.findFirst({
                  where: {
                      id: state.careerId,
                      campaignId: character.campaignId,
                  },
              })
            : null;

        const edition = editionOf(access.campaign.rules);

        const plan = advancement.planPurchase({
            characteristics: readCharacteristics(locked),
            available: advancement.availableXp(
                locked.experience,
                readCharacteristics(locked)
            ),
            request: input,
            rules: advancementFor(access.campaign.rules.advancement, edition),
            step: edition.advanceStep,
            flatTalent: edition.xpTables === 'canon5e',
            careerOnly: edition.xpTables === 'canon5e',
            talent: feat ?? undefined,
            mods,
            spell,
            career:
                state && row
                    ? { state, tiers: toCareerData(row).tiers }
                    : undefined,
            now: new Date().toISOString(),
            id: randomUUID(),
        });

        if (!plan.ok) {
            const [message, status] = PURCHASE_ERRORS[plan.error];

            throw new ContentError(message, status);
        }

        const next = await withStoredTalentStats(
            tx,
            character.campaignId,
            plan.next
        );

        const knownSpells =
            input.kind === 'spell' ? [...known, input.key] : undefined;

        await tx.character.update({
            where: { id: character.id },
            data: {
                characteristics: characteristicsJson(
                    keepForeign(locked.characteristics, next)
                ),
                ...(knownSpells ? { knownSpells } : {}),
            },
        });

        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.ADVANCE,
                data: {
                    kind: input.kind,
                    key: input.key,
                    from: plan.entry.from,
                    to: plan.entry.to,
                    cost: plan.entry.cost,
                },
            },
        ]);

        return {
            characteristics: next,
            experience: locked.experience,
            available: advancement.availableXp(locked.experience, next),
            entry: plan.entry,
            ...(knownSpells ? { knownSpells } : {}),
        };
    });
}

export async function undoAdvance(gate: CharacterGate): Promise<AdvanceResult> {
    const { access, character } = gate;

    const advancement = advancementOf(gate);

    return prisma.$transaction(async (tx) => {
        const locked = (await lockCharacters(tx, [character.id])).get(
            character.id
        );

        if (!locked)
            throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

        const plan = advancement.planUndo(readCharacteristics(locked));

        if (!plan.ok) throw new ContentError(UNDO_ERRORS[plan.error], 409);

        const next = await withStoredTalentStats(
            tx,
            character.campaignId,
            plan.next
        );

        const knownSpells =
            plan.entry.kind === 'spell'
                ? (await loadKnownSpells(tx, character.id)).filter(
                      (id) => id !== plan.entry.key
                  )
                : undefined;

        await tx.character.update({
            where: { id: character.id },
            data: {
                characteristics: characteristicsJson(
                    keepForeign(locked.characteristics, next)
                ),
                ...(knownSpells ? { knownSpells } : {}),
            },
        });

        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.ADVANCE,
                data: {
                    undo: true,
                    kind: plan.entry.kind,
                    key: plan.entry.key,
                    from: plan.entry.from,
                    to: plan.entry.to,
                    cost: plan.entry.cost,
                },
            },
        ]);

        return {
            characteristics: next,
            experience: locked.experience,
            available: advancement.availableXp(locked.experience, next),
            entry: plan.entry,
            ...(knownSpells ? { knownSpells } : {}),
        };
    });
}
