import { describe, expect, it } from 'vitest';

import {
    syncAllGrantedAttacks,
    syncGrantedAttacks,
} from '../granted-attacks';
import { refreshFromSource } from '../refresh-from-source';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const claw: BattleAttack = {
    id: 'granted:c1:0',
    name: 'Claw',
    type: 'melee',
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const withEffect = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [makeEffect('nw', { grantedAttacks: [claw] })],
    },
});

describe('syncGrantedAttacks', () => {
    it('appends attacks of active effects and is idempotent', () => {
        const once = syncGrantedAttacks(withEffect(makeParticipant({ id: 'a' })));

        expect(once.battleData.attacks.filter((a) => a.id === claw.id)).toHaveLength(1);
        expect(syncGrantedAttacks(once)).toBe(once);
    });

    it('drops the attack once its effect is gone', () => {
        const once = syncGrantedAttacks(withEffect(makeParticipant({ id: 'a' })));

        const gone = syncGrantedAttacks({
            ...once,
            battleData: { ...once.battleData, activeEffects: [] },
        });

        expect(gone.battleData.attacks.some((a) => a.id === claw.id)).toBe(false);
    });

    it('leaves participants without granted attacks untouched', () => {
        const p = makeParticipant({ id: 'a' });

        expect(syncGrantedAttacks(p)).toBe(p);
        expect(syncAllGrantedAttacks([p])).toEqual([p]);
    });

    it('survives a gear refresh that replaces the attack list', () => {
        const live = syncGrantedAttacks(withEffect(makeParticipant({ id: 'a' })));

        const fresh = makeParticipant({ id: 'a' });

        const next = refreshFromSource(live, fresh);

        expect(next.battleData.attacks.some((a) => a.id === claw.id)).toBe(true);
    });
});
