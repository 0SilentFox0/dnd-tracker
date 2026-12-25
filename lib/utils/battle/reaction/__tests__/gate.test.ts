import { describe, expect, it, vi } from 'vitest';

import { createReactionGate } from '../gate';
import { flowOf, hit, mk, parry, shieldSpell, wizard } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const spells = new Map([['shield', shieldSpell]]);

const foe = mk('foe', ParticipantSide.ENEMY);

describe('createReactionGate', () => {
    it('holds the first unanswered trigger and keeps it on the second', () => {
        const flow = flowOf([foe, wizard()]);

        const gate = createReactionGate({ spells, dmUserIds: null });

        expect(gate.react(flow, hit())).toBeUndefined();
        expect(gate.react(flow, hit({ total: 3 }))).toBeUndefined();
        expect(gate.held()?.key).toBe('react:hitAgainst:wiz:0');
        expect(gate.held()?.info.total).toBeUndefined();
    });

    it('counts triggers per target even when nobody can react', () => {
        const flow = flowOf([foe, wizard()]);

        const gate = createReactionGate({ spells, dmUserIds: null });

        gate.react(flow, hit({ targetId: 'foe', attackerId: 'wiz' }));
        gate.react(flow, hit());
        gate.react(flow, hit());

        expect(gate.held()?.key).toBe('react:hitAgainst:wiz:0');

        const second = createReactionGate({
            spells,
            choices: { 'react:hitAgainst:wiz:0': [] },
            dmUserIds: null,
        });

        second.react(flow, hit());
        second.react(flow, hit());

        expect(second.held()?.key).toBe('react:hitAgainst:wiz:1');
    });

    it('an empty answer runs nothing and holds nothing', () => {
        const wiz = wizard();

        const flow = flowOf([foe, wiz]);

        const gate = createReactionGate({
            spells,
            choices: { 'react:hitAgainst:wiz:0': [] },
            dmUserIds: null,
        });

        expect(gate.react(flow, hit())).toEqual({ reacted: [], modifiers: {} });
        expect(gate.held()).toBeNull();
        expect(flow.ps[1]).toBe(wiz);
    });

    it('answered Shield spends the slot and the reaction', () => {
        const wiz = wizard();

        const flow = flowOf([foe, wiz]);

        const gate = createReactionGate({
            spells,
            choices: {
                'react:hitAgainst:wiz:0': [
                    {
                        reactorId: 'wiz',
                        optionId: 'spell:shield',
                        slotLevel: 1,
                    },
                ],
            },
            dmUserIds: null,
        });

        const out = gate.react(flow, hit());

        const after = flow.ps.find((p) => p.basicInfo.id === 'wiz')!;

        expect(out?.reacted).toEqual(['wiz']);
        expect(after.actionFlags.hasUsedReaction).toBe(true);
        expect(after.spellcasting.spellSlots?.['1'].current).toBe(1);
        expect(
            ruleSystemOf(flow.ctx.rules).magic.resource?.slotKeyFor(after, 1)
        ).toBeDefined();
        expect(JSON.stringify(after.battleData.activeEffects)).toContain(
            '"flat":5'
        );
    });

    it('does not consume rng while building offers', () => {
        const rng = vi.fn(() => 0.5);

        const flow = flowOf([foe, wizard()]);

        flow.ctx = { ...flow.ctx, rng };

        createReactionGate({ spells, dmUserIds: null }).react(flow, hit());

        expect(rng).not.toHaveBeenCalled();
    });

    it('answered Parry ability records modifiers', () => {
        const flow = flowOf([
            foe,
            mk('wiz', ParticipantSide.ALLY, {}, [parry]),
        ]);

        const gate = createReactionGate({
            spells,
            choices: {
                'react:hitAgainst:wiz:0': [
                    { reactorId: 'wiz', optionId: `ability:${parry.key}` },
                ],
            },
            dmUserIds: null,
        });

        const out = gate.react(flow, hit());

        expect(out?.modifiers.wiz).toMatchObject([
            { kind: 'modifyStat', stat: 'armor', flat: 2 },
        ]);
        expect(flow.ps[1].actionFlags.hasUsedReaction).toBe(true);
    });
});
