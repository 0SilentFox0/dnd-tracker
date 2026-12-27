import { describe, expect, it } from 'vitest';

import { context, goblin, participant } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyMainActionUsed } from '@/lib/utils/battle/participant';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { FEAT_MECHANICS } from '@/scripts/templates/systems/d20/srd/overrides/feats';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const merge = FEAT_MECHANICS[
    'srd-2024_boon-of-the-night-spirit'
].abilities?.find((a) => a.id === 'merge-with-shadows');

if (!merge) throw new Error('merge-with-shadows missing');

const ability = resolved({ id: merge.id, name: merge.name, ...merge.core });

const hero: BattleParticipant = (() => {
    const p = participant('hero', { controlledBy: 'user-1' }, {});

    return {
        ...p,
        battleData: {
            ...p.battleData,
            position: { x: 1, y: 1 },
            resolvedAbilities: [ability],
        },
    };
})();

const mapIn = (
    ambientLight: 'bright' | 'dim' | 'darkness'
): BattleMapConfig => ({
    cols: 10,
    rows: 10,
    background: null,
    opacity: 0.3,
    ambientLight,
});

const run = (light: 'bright' | 'dim' | 'darkness') => {
    const base = context({ participants: [hero, goblin] });

    return bonusActionMutation(
        { ...base, meta: { ...base.meta, map: mapIn(light) } },
        {
            participantId: 'hero',
            abilityKey: ability.key,
        }
    );
};

describe('boon of the night spirit: Merge with Shadows', () => {
    it.each(['dim', 'darkness'] as const)(
        'in %s light makes the bearer invisible and keeps it after the bonus action',
        async (light) => {
            const r = await run(light);

            const h = r.participants.find((p) => p.basicInfo.id === 'hero')!;

            expect(hasEffectMarker(h, 'invisible')).toBe(true);
            expect(h.actionFlags.hasUsedBonusAction).toBe(true);
        }
    );

    it('is refused in bright light', async () => {
        await expect(run('bright')).rejects.toThrow(
            expect.objectContaining({
                message: API_ERRORS.BATTLE_ABILITY_CONDITION_UNMET,
            })
        );
        await expect(run('bright')).rejects.toBeInstanceOf(BattleRuleError);
    });

    it('invisibility ends when the bearer spends an action', async () => {
        const r = await run('dim');

        const h = r.participants.find((p) => p.basicInfo.id === 'hero')!;

        expect(hasEffectMarker(applyMainActionUsed(h, DEFAULT_RULES), 'invisible')).toBe(
            false
        );
    });
});
