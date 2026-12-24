import type { CharacterJoinGuard } from '@/lib/server/systems/types';
import { isRecord } from '@/lib/utils/common/is-record';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { readCorruption } from '@/systems/wfrp/rules/corruption/read';

export const soulLostGuard: CharacterJoinGuard = ({ characteristics }) =>
    isRecord(characteristics) &&
    readCorruption(characteristics.corruption)?.soulLost
        ? WFRP_ERRORS.BATTLE_CHARACTER_SOUL_LOST
        : undefined;
