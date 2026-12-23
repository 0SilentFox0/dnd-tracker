import { foreignKeys, type OwnFields } from './foreign-keys';
import {
    PARTICIPANT_STATE,
    SCENE_SLOT,
    type SceneMomentum,
    type WfrpParticipantState,
} from './slots';

import { ParticipantSide } from '@/lib/constants/battle';
import type { SlotCodec, SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

const STATE_FIELDS: OwnFields<WfrpParticipantState> = {
    fortune: true,
    fate: true,
    fortuneTemp: true,
    momentum: true,
    momentumAttack: true,
    outOfFight: true,
    noMagicThisTurn: true,
    lastHand: true,
    meleeHit: true,
    channelledSl: true,
    channelledNow: true,
    miscastSl: true,
    malignant: true,
    lastCast: true,
    dispelProgress: true,
    dispelRound: true,
    entangledStrength: true,
    moveMode: true,
    aim: true,
    actLastRound: true,
    actLastNext: true,
    actLastSlot: true,
    oopsPenalty: true,
    defensive: true,
    engagedWith: true,
    grapple: true,
    mounted: true,
    breathRoll: true,
    weaponWear: true,
    fireWounds: true,
    critWounds: true,
    dyingRounds: true,
    stabilisedUntil: true,
    sin: true,
    gateFailed: true,
    conditionTests: true,
    conditionRules: true,
    guardUsed: true,
    sessionUsed: true,
    psychologyTested: true,
    fear: true,
    fearTestBy: true,
    frenzy: true,
    frenzyTried: true,
    compelled: true,
    hatredKill: true,
    pending: true,
};

const SCENE_FIELDS: OwnFields<Record<ParticipantSide, true>> = {
    [ParticipantSide.ALLY]: true,
    [ParticipantSide.ENEMY]: true,
};

const foreignOf = (
    codec: Pick<SlotCodec<unknown>, 'key'>,
    slot: SystemSlot | undefined | null,
    own: Readonly<Record<string, true>>
) => foreignKeys(slot?.key === codec.key ? slot.data : undefined, own);

export const wfrpState = (p: BattleParticipant): WfrpParticipantState =>
    PARTICIPANT_STATE.read(p.battleData.system) ?? {};

/** A `patch` key set to `undefined` drops the field; an empty state is never written into a missing slot */
export function wfrpStateData(
    p: BattleParticipant,
    patch: Partial<WfrpParticipantState>
): Partial<BattleData> {
    const slot = p.battleData.system;

    const data = Object.fromEntries(
        Object.entries({
            ...foreignOf(PARTICIPANT_STATE, slot, STATE_FIELDS),
            ...wfrpState(p),
            ...patch,
        }).filter(([, v]) => v !== undefined)
    ) as WfrpParticipantState;

    const hasSlot = PARTICIPANT_STATE.read(slot) !== undefined;

    if (!hasSlot && Object.keys(data).length === 0) return {};

    return { system: PARTICIPANT_STATE.write(data, slot) };
}

export const withWfrpState = (
    p: BattleParticipant,
    patch: Partial<WfrpParticipantState>
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, ...wfrpStateData(p, patch) },
});

export const wfrpSceneSlot = (
    momentum: SceneMomentum,
    prev: SystemSlot | undefined | null
): SystemSlot =>
    SCENE_SLOT.write(
        { ...foreignOf(SCENE_SLOT, prev, SCENE_FIELDS), ...momentum },
        prev
    );
