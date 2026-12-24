import characters from '../fixtures/legacy/characteristics.json';
import participants from '../fixtures/legacy/participants-flat.json';

import type { StoredParticipant } from '@/lib/utils/battle/store/types';

/** Rows of a battle saved while the wfrp base owned the whole participant state */
export const LEGACY_PARTICIPANTS =
    participants as unknown as StoredParticipant[];

export const LEGACY_CHARACTERS = characters as unknown as {
    name: string;
    characteristics: Record<string, unknown>;
}[];

/** Every flat field of the state at that moment; the list stays when a module takes a field over */
export const FLAT_FIELDS = [
    'actLastNext',
    'actLastRound',
    'actLastSlot',
    'aim',
    'breathRoll',
    'channelledNow',
    'channelledSl',
    'compelled',
    'conditionRules',
    'conditionTests',
    'critWounds',
    'defensive',
    'dispelProgress',
    'dispelRound',
    'dyingRounds',
    'engagedWith',
    'entangledStrength',
    'fate',
    'fear',
    'fearTestBy',
    'fireWounds',
    'fortune',
    'fortuneTemp',
    'frenzy',
    'frenzyTried',
    'gateFailed',
    'grapple',
    'guardUsed',
    'hatredKill',
    'lastCast',
    'lastHand',
    'malignant',
    'meleeHit',
    'miscastSl',
    'momentum',
    'momentumAttack',
    'mounted',
    'moveMode',
    'noMagicThisTurn',
    'oopsPenalty',
    'outOfFight',
    'pending',
    'psychologyTested',
    'sessionUsed',
    'sin',
    'stabilisedUntil',
    'weaponWear',
] as const;

export type FlatField = (typeof FLAT_FIELDS)[number];

/** The flat fields `wfrppsychology` reads and writes now */
export const PSYCHOLOGY_FIELDS = [
    'compelled',
    'fear',
    'fearTestBy',
    'frenzy',
    'frenzyTried',
    'hatredKill',
    'psychologyTested',
] as const satisfies readonly FlatField[];

/** The flat fields `wfrpmagic` reads and writes now */
export const MAGIC_FIELDS = [
    'channelledNow',
    'channelledSl',
    'dispelProgress',
    'dispelRound',
    'lastCast',
    'malignant',
    'miscastSl',
    'noMagicThisTurn',
] as const satisfies readonly FlatField[];

export const slotData = (row: StoredParticipant) =>
    (row.state.system as { data: Record<string, unknown> }).data;
