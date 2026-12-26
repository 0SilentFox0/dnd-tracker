import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import type { Translator } from '@/lib/i18n/translate/translator';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { actionsOf } from '@/lib/utils/battle/actions/access';
import { effectSummary } from '@/lib/utils/battle/view/effect-summary';
import { playerMap } from '@/lib/utils/battle/view/redaction/player-map';
import { redactParticipantsForViewer } from '@/lib/utils/battle/view/redaction/redact-participants';
import { PLAYER_VIEWER } from '@/lib/utils/battle/view/redaction/visibility';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';
import { studiableZones } from '@/systems/d20/rules/actions/study';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const source = { participantId: 'foe', name: 'foe' };

const held = (id: string, over: Partial<ActiveEffect>) =>
    makeEffect(id, { type: 'condition', source, ...over });

const EFFECTS: Record<string, ActiveEffect[]> = {
    restrained: [
        held('r', {
            effects: [{ type: 'restrained', value: 0 }],
            escapeDc: 15,
        }),
    ],
    illusion: [
        held('i', {
            dotDamage: {
                damagePerRound: 4,
                damageType: 'psychic',
                studyDc: 14,
            },
        }),
    ],
    bleeding: [
        held('b', {
            dotDamage: {
                damagePerRound: 4,
                damageType: 'necrotic',
                endCheck: { skill: 'medicine', dc: 13 },
            },
        }),
    ],
    saveByAction: [
        held('s', { saveEnds: { ability: 'wisdom', dc: 15, by: 'action' } }),
    ],
    cured: [held('c', { cureSave: { ability: 'constitution', dc: 15 } })],
    swallowed: [
        held('w', {
            offMap: {
                mode: 'engulfed',
                escape: { ability: 'strength', dc: 15 },
                regurgitate: { damage: 30, dc: 15, feet: 10 },
            },
        }),
    ],
    grappledRider: [
        held('g', {
            effects: [{ type: 'grappled', value: 0 }],
            escapeDc: 12,
            hitRider: { save: { ability: 'strength', dc: 12 } } as never,
        }),
    ],
};

const hero = (activeEffects: ActiveEffect[]): BattleParticipant => {
    const p = makeParticipant({ id: 'me' });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy: 'u1' },
        battleData: { ...p.battleData, activeEffects },
    };
};

const foe = makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY });

const viewer = { ...PLAYER_VIEWER, userId: 'u1' };

const RULES: [string, Ruleset][] = [
    ['default', DEFAULT_RULES],
    ['wfrp preset', WFRP_RULES],
    ...Object.keys(RULE_SYSTEM_REGISTRY).map(
        (key): [string, Ruleset] => [
            key,
            { ...DEFAULT_RULES, system: { key } } as Ruleset,
        ]
    ),
];

const text = ((key: string, values?: object) =>
    `${key} ${JSON.stringify(values ?? {})}`) as unknown as Translator;

const offered = (me: BattleParticipant, rules: Ruleset) => {
    const actions = actionsOf(rules);

    const all = [me, foe];

    return {
        actions: Object.keys(actions.catalog).map((key) => ({
            key,
            cost: actions.cost(key, me, all),
            ...actions.available(key, me, all, null, rules),
            targets: actions
                .targets(key, me, all, null)
                .map((p) => p.basicInfo.id),
        })),
        standUp: actions.canStandUp(me, rules),
        hints: me.battleData.activeEffects.map((e) => effectSummary(e, text)),
    };
};

describe('a player keeps every action on their own participant', () => {
    describe.each(RULES)('%s', (_name, rules) => {
        it.each(Object.entries(EFFECTS))('%s', (_case, effects) => {
            const raw = hero(effects);

            const [seen] = redactParticipantsForViewer(
                viewer,
                [raw, foe],
                rules
            );

            expect(seen).not.toBe(raw);
            expect(offered(seen, rules)).toEqual(offered(raw, rules));
        });
    });

    it('no DC is left in what the player gets', () => {
        const all = Object.values(EFFECTS).flat();

        const [seen] = redactParticipantsForViewer(
            viewer,
            [hero(all), foe],
            DEFAULT_RULES
        );

        expect(JSON.stringify(seen.battleData.activeEffects)).not.toMatch(
            /"(dc|escapeDc|studyDc)":[1-9]/i
        );
    });

    it('illusion zones can be studied on the map a player gets', () => {
        const me = hero([]);

        me.battleData.position = { x: 0, y: 0 };

        const map = {
            cols: 10,
            rows: 10,
            terrain: { '1:0': { zoneId: 'z' } },
            spellZones: {
                z: { illusion: true, dc: 15, casterId: 'foe' },
            },
        } as unknown as BattleMapConfig;

        const shown = playerMap(map, {
            sight: { visible: null, mode: 'off' } as never,
            participants: [me, foe],
            dmUserIds: null,
            userId: 'u1',
        });

        const ids = (m: BattleMapConfig) =>
            studiableZones(m, me, DEFAULT_RULES).map(([id]) => id);

        expect(ids(map)).toEqual(['z']);
        expect(ids(shown)).toEqual(['z']);
    });
});
