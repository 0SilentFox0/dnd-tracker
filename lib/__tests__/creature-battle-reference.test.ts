import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { fireBurst } from '@/lib/utils/battle/maneuvers/fire-burst';
import {
    regurgitateAtTurnEnd,
    trackSwallowDamage,
} from '@/lib/utils/battle/participant/presence/swallow';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import type { StoredParticipant } from '@/lib/utils/battle/store/types';
import { buildInlineSummon } from '@/lib/utils/battle/summon/inline-summon';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { releaseGrapples } from '@/systems/d20/rules/actions/grapple/links';
import type { BattleParticipant } from '@/types/battle';

// The stored-*.json rows are battles saved before 5e left the battle core: never regenerate them.
const DIR = join(__dirname, 'fixtures/creature-battle');

const SYSTEMS = ['dnd5e', 'homm', 'wfrp'] as const;

const pretty = (value: unknown) =>
    `${JSON.stringify(JSON.parse(stableStringify(value)), null, 1)}\n`;

const seeded = () => {
    let seed = 7;

    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

const unit = (over: Record<string, unknown>) =>
    ({
        campaignId: 'c1',
        raceId: null,
        level: 5,
        strength: 18,
        dexterity: 12,
        constitution: 16,
        intelligence: 10,
        wisdom: 14,
        charisma: 16,
        armorClass: 15,
        initiative: 1,
        speed: 30,
        gridSize: 1,
        maxHp: 90,
        proficiencyBonus: 3,
        attacks: [
            {
                name: 'Claw',
                attackBonus: 6,
                damageDice: '2d6+4',
                damageType: 'slashing',
                type: AttackType.MELEE,
            },
        ],
        knownSpells: ['bolt'],
        avatar: null,
        createdAt: new Date(0),
        immunities: [],
        morale: 0,
        maxTargets: 1,
        minTargets: 1,
        legendaryActions: 0,
        legendaryResistances: 0,
        saveProficiencies: [],
        ...over,
    }) as unknown as UnitFromPrisma;

const BOSS = unit({
    id: 'boss',
    name: 'Boss',
    cr: 8,
    legendaryActions: 3,
    legendaryResistances: 2,
    saveProficiencies: ['constitution', 'wisdom'],
    spellcasting: {
        ability: 'charisma',
        attackBonus: 7,
        spells: [
            { spellId: 'bolt' },
            { spellId: 'storm', perBattle: 2, castLevel: 3, recharge: 5 },
        ],
    },
    statblock: {
        lairResistances: 1,
        creatureType: 'dragon',
        size: 'large',
        languages: ['draconic'],
    },
});

const GRUNT = unit({ id: 'grunt', name: 'Grunt', maxHp: 20 });

const rulesOf = (key: (typeof SYSTEMS)[number]): Ruleset =>
    parseRules(initialRules({ key }));

beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
});

afterAll(() => {
    vi.useRealTimers();
});

describe.each(SYSTEMS)('a creature of %s', (key) => {
    const rules = rulesOf(key);

    const build = (row: UnitFromPrisma) =>
        createBattleParticipantFromUnit(
            row,
            'b1',
            ParticipantSide.ENEMY,
            1,
            undefined,
            rules
        );

    it('enters a battle as before', async () => {
        const boss = await build(BOSS);

        const summoned = await buildInlineSummon({
            req: {
                ownerId: boss.basicInfo.id,
                count: 1,
                inline: { name: 'Rat', hp: 3, ac: 10, size: 'small' },
            } as never,
            owner: boss,
            order: [boss],
            number: 1,
            opts: { campaignId: 'c1', battleId: 'b1', rules },
        });

        await expect(
            pretty([boss, await build(GRUNT), summoned])
        ).toMatchFileSnapshot(join(DIR, `built-${key}.json`));
    });

    it('plays a turn from a stored battle as before', async () => {
        const rows = JSON.parse(
            readFileSync(join(DIR, `stored-${key}.json`), 'utf8')
        ) as StoredParticipant[];

        for (const row of rows)
            expect(hashJson(row.snapshot)).toBe(row.snapshotHash);

        const rng = seeded();

        let ps: BattleParticipant[] = rows.map((r) => joinParticipant(r, 'b1'));

        const log: unknown[] = [];

        const find = (id: string) => ps.find((p) => p.basicInfo.id === id)!;

        const [boss, grunt, victim, food] = ps.map((p) => p.basicInfo.id);

        const burst = fireBurst(ps, {
            actorId: grunt,
            name: 'Burst',
            percentOfAttack: 100,
            targetIds: [boss],
            maxTargets: 1,
            round: 1,
            rng,
            rules,
        });

        ps = burst.participants;
        log.push(...burst.messages);

        ps = trackSwallowDamage(ps, {
            type: 'damageTaken',
            actorId: food,
            targetId: boss,
            amount: 12,
        } as never);

        const spat = regurgitateAtTurnEnd(ps, { round: 1, rng, rules });

        ps = spat.participants;
        log.push(...spat.messages);

        const eased = removeEffects(find(victim), (e) => e.id === 'tired-2');

        ps = ps.map((p) => (p.basicInfo.id === victim ? eased.participant : p));

        const freed = releaseGrapples(ps, boss, 'out of reach');

        ps = freed.participants;
        log.push(...freed.messages);

        let scene = {
            round: 1,
            turnIndex: 0,
            sceneState: undefined,
            pendingSummons: [],
        } as never;

        let pending: BattleParticipant[] = [];

        for (let turn = 0; turn < ps.length + 1; turn++) {
            const out = advanceTurn({
                participants: ps,
                pending,
                scene,
                rules,
                rng,
            });

            ps = out.participants;
            pending = out.pending;
            scene = { ...(scene as object), ...out.scene } as never;
            log.push(
                ...out.actions.map((a) => [a.actionType, a.resultText ?? ''])
            );
        }

        const saved = ps.map((p, orderIndex) =>
            splitParticipant(p, { orderIndex, isPending: false })
        );

        await expect(pretty({ saved, log, scene })).toMatchFileSnapshot(
            join(DIR, `played-${key}.json`)
        );
    });
});
