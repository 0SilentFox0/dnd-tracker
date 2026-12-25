import { describe, expect, it, vi } from 'vitest';

import { executeReactions } from '../execute';
import { withoutReaction } from '../gate';
import { reactionOffers } from '../offers';
import {
    D20,
    flowOf,
    hit,
    mk,
    parry,
    reactionAbility,
    shieldSpell,
} from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';

const spells = new Map<string, CastableSpell>();

const offersFor = (ps: ReturnType<typeof flowOf>['ps']) =>
    reactionOffers({
        info: hit(),
        participants: ps,
        spells,
        rules: D20,
        map: null,
        round: 1,
        dmUserIds: null,
    });

describe('executeReactions', () => {
    it('skips a reactor that was killed by an earlier reaction', () => {
        const killer = reactionAbility(
            'smite',
            { on: 'hitAgainst', whose: 'ally' },
            [{ kind: 'dealDamage', amount: 100, target: 'eventTarget' }]
        );

        const ps = [
            mk('foe', ParticipantSide.ENEMY),
            mk('a', ParticipantSide.ALLY, {}, [killer]),
            mk('wiz', ParticipantSide.ALLY, {}, [parry]),
        ];

        const flow = flowOf(ps);

        const offers = offersFor(ps);

        expect(offers.map((o) => o.reactorId)).toEqual(['a', 'wiz']);

        const out = executeReactions(flow, {
            info: hit(),
            offers,
            spells,
            chosen: [
                { reactorId: 'a', optionId: `ability:${killer.key}` },
                { reactorId: 'wiz', optionId: `ability:${parry.key}` },
            ],
        });

        expect(out.reacted).toEqual(['a']);
        expect(out.modifiers.wiz).toBeUndefined();
    });

    it('ignores an option that was not offered', () => {
        const ps = [
            mk('foe', ParticipantSide.ENEMY),
            mk('wiz', ParticipantSide.ALLY, {}, [parry]),
        ];

        const out = executeReactions(flowOf(ps), {
            info: hit(),
            offers: offersFor(ps),
            spells,
            chosen: [{ reactorId: 'wiz', optionId: 'ability:nope' }],
        });

        expect(out.reacted).toEqual([]);
    });
});

describe('withoutReaction', () => {
    it('drops react and keeps rider and negate', () => {
        const rider = vi.fn();

        const react = vi.fn();

        const base = Object.assign(() => undefined, { rider, react });

        const copy = withoutReaction(base as CritPicker)!;

        expect(copy.react).toBeUndefined();
        expect(copy.rider).toBe(rider);
        expect(withoutReaction(undefined)).toBeUndefined();
    });

    it('Hellish Rebuke inline cast never calls react on the picker', () => {
        const rebuke = {
            ...shieldSpell,
            id: 'rebuke',
            name: 'Hellish Rebuke',
            level: 0,
            definition: {
                ...shieldSpell.definition,
                targeting: { kind: 'enemy', range: 60 },
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: 5,
                        damageType: 'fire',
                    },
                ],
                casting: { reactionOn: { on: 'damageTaken' } },
            },
        } as unknown as CastableSpell;

        const react = vi.fn();

        const crit = Object.assign(() => undefined, { react }) as CritPicker;

        const ps = [
            mk('foe', ParticipantSide.ENEMY),
            mk('wiz', ParticipantSide.ALLY, {
                spellcasting: { spellSlots: {}, knownSpells: ['rebuke'] },
            }),
        ];

        const flow = flowOf(ps, crit);

        const map = new Map([['rebuke', rebuke]]);

        const info = hit({ on: 'damageTaken', damage: 4 });

        const offers = reactionOffers({
            info,
            participants: ps,
            spells: map,
            rules: D20,
            map: null,
            round: 1,
            dmUserIds: null,
        });

        executeReactions(flow, {
            info,
            offers,
            spells: map,
            chosen: [{ reactorId: 'wiz', optionId: 'spell:rebuke' }],
        });

        expect(react).not.toHaveBeenCalled();
    });
});
