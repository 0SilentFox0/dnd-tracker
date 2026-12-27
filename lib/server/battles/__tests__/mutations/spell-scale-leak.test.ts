import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { slotLevelsFor } from '@/lib/utils/battle/counter/eligibility';
import { viewerOf } from '@/lib/utils/battle/pipeline/battle-response';
import { redactionCtxOf } from '@/lib/utils/battle/pipeline/redaction-ctx';
import { eventToBattleAction } from '@/lib/utils/battle/store';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import {
    PLAYER_VIEWER,
    sanitizeLogEntry,
} from '@/lib/utils/battle/view/redaction/visibility';
import { scaleHero, scaleRules, SECRET } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const bolt = {
    id: 's1',
    campaignId: 'c1',
    name: 'Bolt',
    level: 1,
    groupId: null,
    icon: null,
    dice: 1,
    dieSides: 6,
    cost: 'action',
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
    spellEffects: [
        {
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType: 'fire',
        },
    ],
    raceModifiers: [],
} as unknown as Spell;

const heroOf = (rules: Ruleset, value?: number) => {
    const base = participant('hero', { controlledBy: 'user-1' });

    const p = scaleHero(
        {
            ...base,
            spellcasting: {
                spellSlots: { '1': { max: 4, current: 4 } },
                knownSpells: ['s1'],
            },
        },
        rules
    );

    return value === undefined
        ? p
        : {
              ...p,
              battleData: {
                  ...p.battleData,
                  scales: { doom: { value, min: -91, max: 97 } },
              },
          };
};

const seer = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [
            {
                key: 'sight',
                id: 'sight',
                name: 'Sight',
                trigger: { event: 'passive' },
                effects: [{ kind: 'flag', flag: 'seeEnemyHp' }],
                source: { type: 'skill', id: 'sight', name: 'Sight' },
            },
        ],
    },
});

function run(
    rules: Ruleset,
    caster: BattleParticipant,
    body: Record<string, unknown> = {}
) {
    const base = context({ participants: [caster, goblin], rng: () => 0.5 });

    return createSpellMutation({
        loadSpell: async () => bolt,
        loadPool: async () => ({ units: [], races: [] }),
    })(
        { ...base, meta: { ...base.meta, rules } },
        {
            casterId: 'hero',
            spellId: 's1',
            targetIds: ['gob'],
            diceRolls: [4],
            ...body,
        } as never
    );
}

const owner = viewerOf({ userId: 'user-1' }, [
    heroOf(scaleRules()),
    goblin,
]);

/** The entries as the log serves them to the viewer */
const readBy = (
    viewer: typeof owner,
    rules: Ruleset,
    out: Awaited<ReturnType<typeof run>>,
    participants = out.participants
) =>
    (out.events ?? []).map((e, seq) =>
        sanitizeLogEntry(
            eventToBattleAction({ ...e, seq } as never, 'b1'),
            viewer,
            redactionCtxOf(
                { map: null, rules, dmUserIds: [] },
                participants,
                null
            )
        )
    );

const text = (value: unknown) => JSON.stringify(value);

describe('a scale of the DM pays without reaching a player', () => {
    const rules = scaleRules();

    it('a) rules and the hero in the battle answer', () => {
        const hero = heroOf(rules);

        const [seen] = redactParticipantsForViewer(
            owner,
            [hero, goblin],
            rules
        );

        expect(text(hero)).toMatch(SECRET);
        expect(seen!.spellcasting.layer).toMatchObject({ veiled: true });
        expect(text([seen!.spellcasting, seen!.battleData])).not.toMatch(
            SECRET
        );
        expect(text(stripPlayerHiddenRules(rules).magicLayers)).not.toMatch(
            SECRET
        );
    });

    it('c) the refusal names nothing', async () => {
        await expect(run(rules, heroOf(rules, -91))).rejects.toMatchObject({
            message: API_ERRORS.CAST_SCALE,
        });

        const error = await run(rules, heroOf(rules, -91)).catch((e) => e);

        expect(error.params).toBeUndefined();
    });

    it('d) the log of a paid cast, and e) its preview', async () => {
        const out = await run(rules, heroOf(rules));

        expect(text(out.events)).toContain('battleLog.magic.paidScale');

        const log = text(readBy(owner, rules, out));

        expect(log).toContain('battleLog.magic.paidScaleHidden');
        expect(log).not.toMatch(SECRET);

        const preview = await run(rules, heroOf(rules), { preview: true });

        expect(text(preview.response)).not.toMatch(SECRET);
    });

    it.each([
        ['own hero', ParticipantSide.ALLY, 'user-1'],
        ['ally', ParticipantSide.ALLY, 'user-2'],
        ['enemy', ParticipantSide.ENEMY, 'dm'],
    ])(
        'g) a preview for a reader of enemy stats keeps the scale closed: %s',
        async (_n, side, controlledBy) => {
            const hero = seer(heroOf(rules));

            const watcher = seer(participant('eye', { controlledBy: 'user-1' }));

            const out = await run(rules, hero, { preview: true });

            expect(text(out.response)).toContain('paidScaleHidden');
            expect(text(out.response)).not.toMatch(SECRET);

            const paid = await run(rules, heroOf(rules));

            const others = paid.participants.map((p) =>
                p.basicInfo.id === 'hero'
                    ? {
                          ...p,
                          basicInfo: { ...p.basicInfo, side, controlledBy },
                      }
                    : p
            ) as BattleParticipant[];

            const viewer = viewerOf({ userId: 'user-1' }, [watcher, goblin]);

            expect(viewer.canSeeEnemyHp).toBe(true);

            const log = text(readBy(viewer, rules, paid, others));

            expect(log).toContain('paidScaleHidden');
            expect(log).not.toMatch(SECRET);
        }
    );

    it('a reader of enemy stats keeps the other numbers and a visible scale', () => {
        const viewer = viewerOf({ userId: 'user-1' }, [
            seer(heroOf(rules)),
            goblin,
        ]);

        const lines = [
            textRef('battleLog.dm.hpChanged', {
                name: goblin.basicInfo.name,
                old: 9,
                new: 4,
            }),
            textRef('battleActions.spell.save', {
                target: goblin.basicInfo.name,
                dc: 15,
            }),
            textRef('battleLog.magic.paidScale', {
                name: goblin.basicInfo.name,
                scale: 'Open',
                from: 8,
                to: 5,
                veil: 'all',
            }),
        ];

        const seen = sanitizeLogEntry(
            {
                actorId: 'gob',
                actorSide: ParticipantSide.ENEMY,
                targets: [],
                hpChanges: [],
                actionDetails: {},
                resultText: '',
                log: lines,
            } as never,
            viewer,
            redactionCtxOf(
                { map: null, rules, dmUserIds: [] },
                [goblin],
                null
            )
        );

        expect(seen.log).toEqual(lines);
    });

    it('f) deltas and reaction options', async () => {
        const out = await run(rules, heroOf(rules));

        const after = out.participants.find((p) => p.basicInfo.id === 'hero')!;

        expect(after.battleData.scales?.doom?.value).toBe(46);

        const patches = redactPatchesForViewer(
            owner,
            [
                {
                    id: 'hero',
                    spellcasting: after.spellcasting,
                    battleData: after.battleData,
                },
            ] as never,
            out.participants,
            rules
        );

        expect(text(patches)).not.toMatch(SECRET);

        expect(
            slotLevelsFor(heroOf(rules), { id: 's1', level: 1 }, rules)
        ).toEqual([1]);
    });

    it('an allies scale tells the other side nothing', async () => {
        const allies = scaleRules('allies');

        const out = await run(allies, heroOf(allies));

        const foe = redactParticipantsForViewer(
            PLAYER_VIEWER,
            [
                { ...goblin, basicInfo: { ...goblin.basicInfo } },
                out.participants.find((p) => p.basicInfo.id === 'hero')!,
            ].map((p) =>
                p.basicInfo.id === 'hero'
                    ? {
                          ...p,
                          basicInfo: { ...p.basicInfo, side: 'enemy' as const },
                      }
                    : p
            ) as BattleParticipant[],
            allies
        )[1]!;

        expect(text([foe.spellcasting, foe.battleData])).not.toMatch(SECRET);

        const enemyLog = readBy(
            PLAYER_VIEWER,
            allies,
            out,
            out.participants.map((p) =>
                p.basicInfo.id === 'hero'
                    ? { ...p, basicInfo: { ...p.basicInfo, side: 'enemy' } }
                    : p
            ) as BattleParticipant[]
        );

        expect(text(enemyLog)).toContain('battleLog.magic.paidScaleHidden');
        expect(text(enemyLog)).not.toMatch(SECRET);
    });
});
