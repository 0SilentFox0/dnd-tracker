import { describe, expect, it } from 'vitest';

import { rollSave } from '../roll-save';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const target = () => makeParticipant({ id: 't', side: ParticipantSide.ENEMY });

const roll = (
    t = target(),
    extra: { advantage?: boolean; disadvantage?: boolean } = {}
) =>
    rollSave({
        target: t,
        ability: 'constitution',
        dc: 10,
        participants: [t],
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        vsSpell: false,
        source: { creatureType: undefined, conditions: [] },
        ...extra,
    });

describe('rollSave input modes', () => {
    it('disadvantage input gives disadvantage', () => {
        expect(roll(target(), { disadvantage: true }).mode).toBe(
            'disadvantage'
        );
    });

    it('both inputs cancel to normal', () => {
        expect(
            roll(target(), { advantage: true, disadvantage: true }).mode
        ).toBe('normal');
    });

    it('advantage input with a disadvantage flag stays normal', () => {
        const t = grantPassive(target(), [
            { kind: 'flag', flag: 'saveDisadvantage', abilities: 'all' },
        ]);

        expect(roll(t, { advantage: true }).mode).toBe('normal');
    });

    it('advantage input alone gives advantage; no input is normal', () => {
        expect(roll(target(), { advantage: true }).mode).toBe('advantage');
        expect(roll().mode).toBe('normal');
    });
});
