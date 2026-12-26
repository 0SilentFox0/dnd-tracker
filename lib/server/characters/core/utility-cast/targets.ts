import { API_ERRORS } from '@/lib/constants/api-errors';
import { ACTIVE_CHARACTER, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import type { CharacterGate } from '@/lib/server/characters/access';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { ContentError } from '@/lib/server/content/errors';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';

export async function resolveCastTargets(
    { access, character }: CharacterGate,
    requested: string[] | undefined,
    limit: number,
    selfOnly: boolean
): Promise<{ id: string; name: string }[]> {
    const own = { id: character.id, name: character.name };

    const ids = [...new Set(requested ?? [character.id])];

    if (ids.length > limit || (selfOnly && ids.some((i) => i !== character.id)))
        throw new ContentError(API_ERRORS.OOC_CAST_BAD_TARGETS, 422);

    if (ids.length === 1 && ids[0] === character.id) return [own];

    const found = await prisma.character.findMany({
        where: {
            id: { in: ids },
            campaignId: character.campaignId,
            ...ACTIVE_CHARACTER,
            // a player names only the heroes they can see; the rest answer like a missing id
            ...(!access.isDM && {
                OR: [
                    { type: CharacterType.PLAYER },
                    { controlledBy: access.userId },
                ],
            }),
        },
        select: { id: true, name: true },
    });

    if (found.length !== ids.length)
        throw new ContentError(API_ERRORS.OOC_CAST_BAD_TARGETS, 422);

    return found;
}

/** Participants of the touched characters for the system hook; the caster's own is reused */
export async function buildTargetParticipants(
    targets: readonly { id: string }[],
    caster: BattleParticipant,
    campaign: { maxLevel: number; rules: Ruleset }
): Promise<Map<string, BattleParticipant>> {
    const casterId = caster.basicInfo.id;

    const out = new Map<string, BattleParticipant>([[casterId, caster]]);

    const others = targets.map((t) => t.id).filter((id) => id !== casterId);

    if (others.length === 0) return out;

    const rows = await prisma.character.findMany({
        where: { id: { in: others } },
        include: { inventory: true },
    });

    for (const row of rows) {
        const { participant } = await buildCharacterParticipant(row, campaign);

        out.set(row.id, participant);
    }

    return out;
}

/** A hook result is either one patch for the caster or `{ characterId: patch }` */
export function patchesByCharacter(
    result: Record<string, unknown> | undefined,
    casterId: string,
    ids: readonly string[]
): Record<string, Record<string, unknown>> {
    if (!result) return {};

    const keys = Object.keys(result);

    const keyed =
        keys.length > 0 && keys.every((k) => ids.includes(k) && isRecord(result[k]));

    return keyed
        ? (result as Record<string, Record<string, unknown>>)
        : { [casterId]: result };
}
