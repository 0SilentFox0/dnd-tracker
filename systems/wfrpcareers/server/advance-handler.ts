import { randomUUID } from 'node:crypto';

import { CharacterLogKind } from '@/lib/constants/characters/log';
import { type CharacterGate, ContentError } from '@/lib/server/systems/kit';
import {
    type Characteristics,
    editionOf,
    type LedgerEntry,
    WFRP_ERRORS,
    wfrpExt,
} from '@/systems/wfrp/rules/public';
import {
    loadFeatsById,
    wfrpServerExt,
    withStoredTalentStats,
} from '@/systems/wfrp/server/public';
import {
    advancementFor,
    availableXp,
    planPurchase,
    planUndo,
    purchaseModsOf,
} from '@/systems/wfrpcareers/rules/advancement';
import type { PurchaseError } from '@/systems/wfrpcareers/rules/advancement/plan';
import {
    changeSheet,
    type SheetChange,
} from '@/systems/wfrpcareers/server/change-sheet';
import { toCareerData } from '@/systems/wfrpcareers/server/content/row';
import type { PurchasePatch } from '@/systems/wfrpcareers/server/purchase-kinds';
import type { AdvanceInput } from '@/systems/wfrpcareers/server/schemas';

export type AdvanceResult = {
    characteristics: Characteristics;
    experience: number;
    available: number;
    entry: LedgerEntry;
} & PurchasePatch;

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

/** What the price of a purchase depends on, read under the row lock */
async function loadPurchase(
    { tx, current }: SheetChange,
    { access, character }: CharacterGate,
    { kind, key }: AdvanceInput
) {
    const { campaignId } = character;

    const talent =
        kind === 'talent'
            ? await tx.feat.findFirst({
                  where: { id: key, campaignId },
                  select: {
                      id: true,
                      xpCost: true,
                      maxRank: true,
                      abilities: true,
                  },
              })
            : null;

    const feats = await loadFeatsById(
        tx,
        campaignId,
        Object.keys(current.talents)
    );

    const own = await wfrpServerExt(access.campaign.rules).purchaseKinds?.[
        kind
    ]?.quote(tx, {
        campaignId,
        characterId: character.id,
        key,
        characteristics: current,
        feats,
    });

    const state = current.career;

    const row = state
        ? await tx.career.findFirst({
              where: { id: state.careerId, campaignId },
          })
        : null;

    return {
        talent: talent ?? undefined,
        mods: purchaseModsOf(current.talents, feats, current.skillAdvances),
        own,
        career:
            state && row
                ? { state, tiers: toCareerData(row).tiers }
                : undefined,
    };
}

export async function advanceCharacter(
    gate: CharacterGate,
    input: AdvanceInput
): Promise<AdvanceResult> {
    const { rules } = gate.access.campaign;

    return changeSheet(gate, async (change) => {
        const { tx, locked, current } = change;

        const { own, ...known } = await loadPurchase(change, gate, input);

        const edition = editionOf(rules);

        const plan = planPurchase({
            ...known,
            characteristics: current,
            available: availableXp(locked.experience, current),
            request: input,
            rules: advancementFor(rules.advancement, edition),
            step: edition.advanceStep,
            flatTalent: edition.xpTables === 'canon5e',
            careerOnly: edition.xpTables === 'canon5e',
            quoted: own?.quote,
            discount: wfrpExt(rules).purchaseDiscount,
            now: new Date().toISOString(),
            id: randomUUID(),
        });

        if (!plan.ok) {
            const [message, status] = PURCHASE_ERRORS[plan.error];

            throw new ContentError(message, status);
        }

        const next = await withStoredTalentStats(
            tx,
            gate.character.campaignId,
            plan.next
        );

        const { from, to, cost } = plan.entry;

        await change.save(next, own?.patch);
        await change.log(CharacterLogKind.ADVANCE, {
            kind: input.kind,
            key: input.key,
            from,
            to,
            cost,
        });

        return {
            characteristics: next,
            experience: locked.experience,
            available: availableXp(locked.experience, next),
            entry: plan.entry,
            ...own?.patch,
        };
    });
}

export async function undoAdvance(gate: CharacterGate): Promise<AdvanceResult> {
    const { access, character } = gate;

    return changeSheet(gate, async ({ tx, locked, current, save, log }) => {
        const plan = planUndo(
            current,
            // the credit goes back to the stored sheet even with its module switched off
            wfrpExt().purchaseDiscount
        );

        if (!plan.ok) throw new ContentError(UNDO_ERRORS[plan.error], 409);

        const next = await withStoredTalentStats(
            tx,
            character.campaignId,
            plan.next
        );

        const { kind, key, from, to, cost } = plan.entry;

        const patch = await wfrpServerExt(
            access.campaign.rules
        ).purchaseKinds?.[kind]?.undo(tx, { characterId: character.id, key });

        await save(next, patch);
        await log(CharacterLogKind.ADVANCE, {
            undo: true,
            kind,
            key,
            from,
            to,
            cost,
        });

        return {
            characteristics: next,
            experience: locked.experience,
            available: availableXp(locked.experience, next),
            entry: plan.entry,
            ...patch,
        };
    });
}
