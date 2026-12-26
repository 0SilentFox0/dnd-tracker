import type { CharacterJoinGuard } from '@/lib/server/systems/types';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { WFRP_ERRORS } from '@/systems/wfrp/rules/public';
import { readCorruption } from '@/systems/wfrpcorruption/rules/read';

export const soulLostGuard: CharacterJoinGuard = ({ characteristics }) =>
    isRecord(characteristics) &&
    readCorruption(characteristics.corruption)?.soulLost
        ? WFRP_ERRORS.BATTLE_CHARACTER_SOUL_LOST
        : undefined;
