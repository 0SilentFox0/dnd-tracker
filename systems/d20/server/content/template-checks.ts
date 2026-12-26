import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    collectKeysAndStrings,
    type SystemTemplateServer,
} from '@/lib/server/systems/kit';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { backgroundAsiRules } from '@/systems/d20/rules/backgrounds/asi';
import { backgroundReferenceError } from '@/systems/d20/rules/backgrounds/integrity';

type ResultCheck = NonNullable<SystemTemplateServer['resultError']>[string];
type RowOf = Parameters<ResultCheck>[1]['before'];

const asiSignature = (backgroundId: string, rowOf: RowOf) => {
    const row = rowOf(backgroundId)?.row;

    const feat =
        typeof row?.originFeatId === 'string'
            ? rowOf(row.originFeatId)?.row
            : undefined;

    return JSON.stringify([
        backgroundAsiRules(row?.choices),
        backgroundAsiRules(feat?.choices),
    ]);
};

/** A source may not take away or re-price what a hero already picked through its background */
const heroPicksError: ResultCheck = async (
    db,
    { campaignId, before, after }
) => {
    const characters = await db.character.findMany({
        where: { campaignId },
        select: { backgroundId: true, backgroundChoices: true },
    });

    for (const { backgroundId, backgroundChoices } of characters) {
        if (!backgroundId) continue;

        if (!after(backgroundId)) return API_ERRORS.BACKGROUND_IN_USE;

        if (
            asiSignature(backgroundId, before) !==
            asiSignature(backgroundId, after)
        )
            return API_ERRORS.BACKGROUND_ASI_IN_USE;

        for (const id of collectKeysAndStrings(backgroundChoices)) {
            const previous = before(id);

            if (previous?.table !== 'feats') continue;

            const updated = after(id);

            if (!updated) return API_ERRORS.FEAT_IN_USE;

            if (
                !jsonEqual(
                    backgroundAsiRules(previous.row.choices),
                    backgroundAsiRules(updated.row.choices)
                )
            )
                return API_ERRORS.BACKGROUND_ASI_IN_USE;
        }
    }

    return null;
};

export const D20_TEMPLATE: SystemTemplateServer = {
    missingRef: { backgrounds: API_ERRORS.BACKGROUND_FEAT_INVALID },
    rowError: {
        backgrounds: (row, { feats, spells }) =>
            backgroundReferenceError(row, feats, spells),
    },
    deleteError: {
        async backgrounds(db, { campaignId, id }) {
            const used = await db.character.findMany({
                where: { campaignId, backgroundId: id },
                select: { id: true },
            });

            return used.length > 0 ? API_ERRORS.BACKGROUND_IN_USE : null;
        },
        async feats(db, { campaignId, id }) {
            const backgrounds = await db.background.findMany({
                where: { campaignId },
            });

            return backgrounds.some(
                (b) =>
                    b.originFeatId === id ||
                    collectKeysAndStrings(b.choices).has(id)
            )
                ? API_ERRORS.FEAT_IN_USE
                : null;
        },
    },
    resultError: { backgrounds: heroPicksError, feats: heroPicksError },
};
