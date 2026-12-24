import { describe, expect, it } from 'vitest';

import { FLAT_FIELDS, LEGACY_PARTICIPANTS } from '../rules/legacy-fixtures';
import { comparable, expectGolden } from './golden';
import { grimRules } from './grim-pack';

import { ParticipantSide } from '@/lib/constants/battle';
import { joinParticipant } from '@/lib/utils/battle/store/split-participant';
import {
    PLAYER_VIEWER,
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';

const VIEWER = { ...PLAYER_VIEWER, userId: 'another-player' };

/** A hero of a second player and an enemy of the DM, with every field the state can hold between them */
const seen = (side: ParticipantSide): BattleParticipant[] =>
    LEGACY_PARTICIPANTS.map((row) => {
        const p = joinParticipant(row, 'b1');

        return {
            ...p,
            basicInfo: { ...p.basicInfo, side, controlledBy: 'owner' },
        };
    });

const stateOf = (p: Partial<BattleParticipant>) =>
    comparable(p.battleData?.system) as { data?: Record<string, unknown> };

describe.each(['canon5e', 'legacy'] as const)('%s', (edition) => {
    const rules = grimRules(edition);

    it.each([ParticipantSide.ENEMY, ParticipantSide.ALLY])(
        'shows another player the same of the %s',
        (side) => {
            expectGolden(
                `redacted-${side}`,
                redactParticipantsForViewer(VIEWER, seen(side), rules)
            );
        }
    );

    it('sends the same patches of the enemies', () => {
        const enemies = seen(ParticipantSide.ENEMY);

        const patches = enemies.map((p) => ({
            id: p.basicInfo.id,
            abilities: { system: p.abilities.system },
            battleData: { system: p.battleData.system },
        }));

        expectGolden(
            'redacted-patches',
            redactPatchesForViewer(VIEWER, patches, enemies, rules)
        );
    });
});

it('covers every field of the state', () => {
    const held = new Set(
        seen(ParticipantSide.ENEMY).flatMap((p) =>
            Object.keys(stateOf(p).data ?? {})
        )
    );

    expect(FLAT_FIELDS.filter((field) => !held.has(field))).toEqual([]);
});
