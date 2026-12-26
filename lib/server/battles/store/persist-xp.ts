import type { Prisma } from '@prisma/client';

import { CharacterStatus } from '@/lib/constants/characters';
import { addExperience } from '@/lib/constants/characters/experience';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import type { Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { lockCharacters } from '@/lib/server/characters/lock';
import {
    type CharacterLogInput,
    writeCharacterLog,
} from '@/lib/server/characters/log';
import type { BattleSettlement } from '@/lib/utils/battle/store/settlement';
import type { NewBattleEvent } from '@/lib/utils/battle/store/types';
import {
    autoXpEnabled,
    battleXpAward,
} from '@/lib/utils/battle/turn/victory/battle-xp';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';

/** Set only by the event that completes the battle */
export function battleResultOf(
    events: NewBattleEvent[]
): 'victory' | 'defeat' | undefined {
    for (const { details } of events) {
        const action = details?.actionDetails as
            | { battleResult?: 'victory' | 'defeat' }
            | undefined;

        if (action?.battleResult) return action.battleResult;
    }

    return undefined;
}

export async function persistBattleXp(
    tx: Pick<
        Prisma.TransactionClient,
        'character' | 'characterLog' | '$queryRaw'
    >,
    battle: {
        campaignId: string;
        battleId: string;
        rules: Ruleset;
        locale: Locale;
    },
    participants: BattleParticipant[],
    events: NewBattleEvent[]
): Promise<BattleSettlement> {
    if (!autoXpEnabled(battle.rules) || battleResultOf(events) !== 'victory')
        return {};

    const award = battleXpAward(participants);

    if (!award) return {};

    const rows = await tx.character.findMany({
        where: {
            id: { in: award.characterIds },
            campaignId: battle.campaignId,
            status: CharacterStatus.ACTIVE,
        },
        select: { id: true },
    });

    if (rows.length === 0) return {};

    const note = (await getTranslator(battle.locale, 'characterProfile'))(
        'battleXpNote'
    );

    const locked = await lockCharacters(
        tx,
        rows.map((r) => r.id)
    );

    const logs: CharacterLogInput[] = [];

    await tx.character.updateMany({
        where: { id: { in: rows.map((r) => r.id) } },
        data: { experience: { increment: award.share } },
    });

    for (const { id } of rows) {
        const total = addExperience(
            locked.get(id)?.experience ?? 0,
            award.share
        );

        logs.push({
            campaignId: battle.campaignId,
            characterId: id,
            actorUserId: null,
            kind: CharacterLogKind.XP,
            data: {
                amount: award.share,
                total,
                note,
                battleId: battle.battleId,
            },
        });
    }

    await writeCharacterLog(tx, logs);

    return Object.fromEntries(rows.map(({ id }) => [id, { xp: award.share }]));
}
