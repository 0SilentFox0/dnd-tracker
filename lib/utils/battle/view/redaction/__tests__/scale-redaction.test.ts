import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { everyParticipant } from '@/lib/utils/battle/__tests__/fixtures/every-field';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import { PLAYER_VIEWER } from '@/lib/utils/battle/view/redaction/visibility';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { ScaleState } from '@/types/battle/scales';

const slot = { key: 'd20', data: {} };

const base = everyParticipant({
    abilities: slot,
    battle: slot,
}) as BattleParticipant;

const rulesWith = (visibleTo: 'all' | 'allies' | 'dm'): Ruleset => ({
    ...DEFAULT_RULES,
    scales: {
        list: [
            ScaleSchema.parse({
                id: 'hidden',
                name: 'Hidden',
                enabled: true,
                color: SCALE_COLORS[0],
                appliesTo: 'all',
                min: -10,
                max: 10,
                start: 0,
                visibleTo,
                keep: 'battle',
                recovery: [],
                fear: false,
                thresholds: [],
            }),
        ],
    },
});

const of = (side: ParticipantSide, controlledBy: string): BattleParticipant => ({
    ...base,
    basicInfo: { ...base.basicInfo, side, controlledBy },
});

const PLAYER = { ...PLAYER_VIEWER, userId: 'me' };

const views = (p: BattleParticipant, rules: Ruleset) => {
    const whole = redactParticipantsForViewer(PLAYER, [p], rules)[0]!;

    const patch = redactPatchesForViewer(
        PLAYER,
        [{ id: p.basicInfo.id, battleData: p.battleData }],
        [p],
        rules
    )[0]!;

    return [whole.battleData, patch.battleData!];
};

describe('hidden numbers of a participant', () => {
    it.each([
        ['an enemy, a scale the rules hide', ParticipantSide.ENEMY, 'dm'],
        ['an enemy, an allies scale', ParticipantSide.ENEMY, 'allies'],
        ['an ally, a DM scale', ParticipantSide.ALLY, 'dm'],
    ] as const)('%s: nothing of the scale or its roll', (_n, side, visibleTo) => {
        for (const data of views(of(side, 'dm'), rulesWith(visibleTo))) {
            expect((data.scales ?? {}) as Record<string, ScaleState>).toEqual(
                {}
            );
            expect(data.lastCheck).toBeUndefined();
        }
    });

    it.each([ParticipantSide.ENEMY, ParticipantSide.ALLY])(
        'settled checks stay with the DM (%s)',
        (side) => {
            for (const data of views(of(side, 'dm'), rulesWith('all')))
                expect(data.settledChecks).toBeUndefined();
        }
    );

    it('the player of the roller sees the die but not the numbers of a DM scale', () => {
        for (const data of views(of(ParticipantSide.ALLY, 'me'), rulesWith('dm')))
            expect(data.lastCheck).toEqual({
                id: 'roll',
                scale: 'hidden',
                sides: 10,
                die: 3,
                outcome: 'halt',
            });
    });

    it('a visible scale shows the whole roll', () => {
        for (const data of views(of(ParticipantSide.ENEMY, 'dm'), rulesWith('all')))
            expect(data.lastCheck).toEqual(base.battleData.lastCheck);
    });
});
