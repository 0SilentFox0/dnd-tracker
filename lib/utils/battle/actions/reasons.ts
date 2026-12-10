import { textRef } from '@/lib/i18n/text-ref';
import type { TextArg, TextRef } from '@/types/text';

export const ACTION_REASONS = [
    'actionUsed',
    'bonusUsed',
    'noBonusAction',
    'noReaction',
    'targetMissing',
    'readiedMissing',
    'enemyRequired',
    'noAttack',
    'noSuchAttack',
    'attackUnavailable',
    'alreadyGrappled',
    'targetTooBig',
    'pushNeedsMap',
    'notProne',
    'standSpeedZero',
    'standNoMovement',
    'notGrappled',
    'noActionSave',
    'noIllusion',
    'noAdjacentAlly',
    'noBoundAlly',
    'noAdjacentEnemy',
    'noRestraint',
    'noWound',
    'reactionUsed',
    'cannotReact',
    'cannotAct',
    'noLegendary',
    'legendaryOwnTurn',
    'legendaryShort',
    'dragNoMovement',
    'castDmOnly',
    'castNoRounds',
    'castPending',
    'castInterrupted',
    'castContinued',
    'castOverrun',
    'manualSpell',
] as const;

export type ActionReason = (typeof ACTION_REASONS)[number];

export const actionReason = (
    reason: ActionReason,
    params?: Record<string, TextArg>
): TextRef => textRef(`battleActions.reject.${reason}`, params);
