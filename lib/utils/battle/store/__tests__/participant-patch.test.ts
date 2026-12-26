import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { mergeParticipantPatch } from '@/lib/utils/battle/client/apply-delta';
import {
    buildParticipantPatch,
    FULL_PARTICIPANT,
    isToldByPatch,
} from '@/lib/utils/battle/store';
import { redactPatchesForViewer } from '@/lib/utils/battle/view/redaction/redact-participants';
import { PLAYER_VIEWER } from '@/lib/utils/battle/view/redaction/visibility';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const before = createMockParticipant({
    spellcasting: {
        ...createMockParticipant().spellcasting,
        spellSlots: { '1': { max: 2, current: 2 } },
    },
});

const effect = {
    id: 'e1',
    name: 'Кровотеча',
    duration: 2,
} as unknown as ActiveEffect;

describe('buildParticipantPatch', () => {
    it('без змін у колонках і стані — null', () => {
        expect(
            buildParticipantPatch(before, structuredClone(before))
        ).toBeNull();
    });

    it('лише змінені поля з колонок і стану, згруповані за розділами', () => {
        const after: BattleParticipant = {
            ...before,
            combatStats: { ...before.combatStats, currentHp: 3 },
            actionFlags: { ...before.actionFlags, hasUsedAction: true },
            battleData: { ...before.battleData, activeEffects: [effect] },
            spellcasting: {
                ...before.spellcasting,
                spellSlots: { '1': { max: 2, current: 1 } },
            },
        };

        expect(buildParticipantPatch(before, after)).toEqual({
            id: before.basicInfo.id,
            combatStats: { currentHp: 3 },
            actionFlags: { hasUsedAction: true },
            battleData: { activeEffects: [effect] },
            spellcasting: { spellSlots: { '1': { max: 2, current: 1 } } },
        });
    });

    it('поле стану зникло (undefined) — потрібен повний учасник', () => {
        const withExtra = {
            ...before,
            battleData: { ...before.battleData, pendingExtraActions: 1 },
        };

        const { pendingExtraActions: _gone, ...battleData } =
            withExtra.battleData;

        expect(
            buildParticipantPatch(withExtra, { ...withExtra, battleData })
        ).toBe(FULL_PARTICIPANT);
    });

    it('what the start of a turn resets goes as a patch, not as the whole participant', () => {
        const spent: BattleParticipant = {
            ...before,
            battleData: {
                ...before.battleData,
                legendary: { actions: 3, actionsLeft: 1, resistLeft: 0 },
                attacksLeft: 0,
                extraMovement: 2,
            },
        };

        const {
            attacksLeft: _attacks,
            extraMovement: _movement,
            ...rest
        } = spent.battleData;

        const after = {
            ...spent,
            battleData: {
                ...rest,
                legendary: { actions: 3, actionsLeft: 3, resistLeft: 0 },
            },
        };

        const patch = {
            id: before.basicInfo.id,
            battleData: { legendary: { actions: 3, actionsLeft: 3, resistLeft: 0 } },
            cleared: ['extraMovement', 'attacksLeft'],
        };

        expect(buildParticipantPatch(spent, after)).toEqual(patch);
        expect(isToldByPatch(spent, after)).toBe(true);
        expect(mergeParticipantPatch(spent, patch)).toEqual(after);
    });

    it('a player is not told that a hidden field of an enemy is gone', () => {
        const enemy: BattleParticipant = {
            ...before,
            basicInfo: { ...before.basicInfo, side: ParticipantSide.ENEMY },
        };

        expect(
            redactPatchesForViewer(
                PLAYER_VIEWER,
                [
                    {
                        id: enemy.basicInfo.id,
                        cleared: ['forcedAction', 'attacksLeft'],
                    },
                ],
                [enemy],
                DEFAULT_RULES
            )
        ).toEqual([{ id: enemy.basicInfo.id, cleared: ['attacksLeft'] }]);
    });

    it('a change beyond the patched fields is not told by a patch', () => {
        expect(
            isToldByPatch(before, {
                ...before,
                combatStats: { ...before.combatStats, armorClass: 30 },
            })
        ).toBe(false);
    });

    it('поля знімка (напр. AC) не потрапляють у патч', () => {
        const after = {
            ...before,
            combatStats: {
                ...before.combatStats,
                armorClass: before.combatStats.armorClass + 2,
            },
        };

        expect(buildParticipantPatch(before, after)).toBeNull();
    });
});
