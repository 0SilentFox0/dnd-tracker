import { describe, expect, it } from 'vitest';

import { applyMainActionUsed } from '../helpers';
import { grantExtraActions } from '../helpers';
import {
    availableActions,
    grantRestricted,
    restrictedActionBlock,
    restrictedOnly,
} from '../restricted-actions';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { spendFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const hasted = () => {
    const p = makeParticipant({ id: 'me' });

    return grantRestricted(grantExtraActions(p, 1, DEFAULT_RULES), 1, ['attack1', 'dash']);
};

describe('restricted extra actions', () => {
    it('a fresh turn has two actions and is not restricted yet', () => {
        const p = hasted();

        expect(availableActions(p, DEFAULT_RULES)).toBe(2);
        expect(p.battleData.restrictedActions?.left).toBe(1);
        expect(restrictedOnly(p, DEFAULT_RULES)).toBe(false);
    });

    it('after the first action only the granted kinds remain', () => {
        const p = applyMainActionUsed(hasted(), DEFAULT_RULES);

        expect(restrictedOnly(p, DEFAULT_RULES)).toBe(true);
        expect(restrictedActionBlock(p, 'spell', DEFAULT_RULES)).not.toBeNull();
        expect(restrictedActionBlock(p, 'dash', DEFAULT_RULES)).toBeNull();
    });

    it('spendFromPool in restricted mode gives a single attack', () => {
        const p = spendFromPool(applyMainActionUsed(hasted(), DEFAULT_RULES), [], DEFAULT_RULES);

        expect(p.actionFlags.hasUsedAction).toBe(true);
        expect(p.battleData.attacksLeft ?? 0).toBe(0);
    });

    it('a plain extra action grants no restriction', () => {
        const p = grantExtraActions(makeParticipant({ id: 'me' }), 1, DEFAULT_RULES);

        expect(p.battleData.restrictedActions).toBeUndefined();
        expect(restrictedActionBlock(p, 'spell', DEFAULT_RULES)).toBeNull();
    });
});
