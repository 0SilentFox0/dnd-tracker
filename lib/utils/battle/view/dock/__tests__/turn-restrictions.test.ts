import { describe, expect, it } from 'vitest';

import { turnRestrictionLines } from '../turn-restrictions';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const base = () => makeParticipant({ id: 'p' });

const withData = (
    p: BattleParticipant,
    data: Partial<BattleParticipant['battleData']>
): BattleParticipant => ({ ...p, battleData: { ...p.battleData, ...data } });

describe('turnRestrictionLines', () => {
    it('is empty without any state', () => {
        expect(turnRestrictionLines(base(), [base()], DEFAULT_RULES)).toEqual([]);
    });

    it('halt gives one forced line', () => {
        const p = withData(base(), { forcedAction: { action: 'halt' } });

        const lines = turnRestrictionLines(p, [p], DEFAULT_RULES);

        expect(lines).toHaveLength(1);
        expect(JSON.stringify(lines[0])).toContain('battle.turn.forced.halt');
    });

    it('flee carries the source name', () => {
        const src = makeParticipant({ id: 's' });

        const p = withData(base(), {
            forcedAction: { action: 'flee', sourceId: 's' },
        });

        expect(JSON.stringify(turnRestrictionLines(p, [p, src], DEFAULT_RULES))).toContain(
            '"source":"s"'
        );
    });

    it('Haste after the first action gives the restricted-only line', () => {
        const p = {
            ...withData(base(), {
                restrictedActions: { only: ['dash'], left: 1 },
                pendingExtraActions: 1,
            }),
            actionFlags: { ...base().actionFlags, hasUsedAction: true },
        };

        expect(JSON.stringify(turnRestrictionLines(p, [p], DEFAULT_RULES))).toContain(
            'battleActions.restricted.only'
        );
    });

    it('Slow markers give two lines', () => {
        const p = withData(base(), {
            activeEffects: [
                makeEffect('slow', {
                    effects: [
                        { type: 'action_or_bonus', value: 1 },
                        { type: 'one_attack', value: 1 },
                    ] as never,
                }),
            ],
        });

        expect(turnRestrictionLines(p, [p], DEFAULT_RULES)).toHaveLength(2);
    });
});
