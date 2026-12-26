import { describe, expect, it } from 'vitest';

import { RETALIATION_KITS, swordUnit } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { packAbility } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const doubleRetaliation = resolved(
    packAbility('units', 'humans-defender-of-faith', 'unit-extra-retaliations')
);

const defender = (abilities?: ResolvedAbility[]) =>
    swordUnit('d', ParticipantSide.ENEMY, abilities);

describe.each(RETALIATION_KITS)(
    '$mode',
    ({ retaliate, retaliateTimes, usedOf }) => {
        describe('лічильник відсічей', () => {
            const retaliations = (d: BattleParticipant, tries: number) =>
                retaliateTimes([swordUnit('a', ParticipantSide.ALLY), d], tries);

            it('Подвійна відсіч: дві відповіді за раунд, третьої немає', () => {
                expect(retaliations(defender([doubleRetaliation]), 3)).toEqual([true, true, false]);
            });

            it('без вміння: одна відповідь', () => {
                expect(retaliations(defender(), 2)).toEqual([true, false]);
            });

            it('лічильник тримається на учаснику', () => {
                const r = retaliate([
                    swordUnit('a', ParticipantSide.ALLY),
                    defender([doubleRetaliation]),
                ]);

                const after = r?.participants.find((p) => p.basicInfo.id === 'd');

                expect(after && usedOf(after)).toBe(1);
                expect(after?.actionFlags.hasUsedReaction).toBe(false);
            });
        });
    }
);
