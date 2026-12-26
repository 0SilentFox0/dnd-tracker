import { type Prisma } from '@prisma/client';

import { HEROES } from './heroes-pack';
import { SIM_PLAYER, SIM_USER } from './simulate-battle-scenario';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/value';
import type { Ability } from '@/lib/utils/abilities/schema';
import { applyResistance, hasImmunity } from '@/lib/utils/battle/resistance';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { d20RowData } from '@/scripts/shared/d20-row-data';
import type { BattleParticipant } from '@/types/battle';

const RACE_PASSIVES_CAMPAIGN_NAME = 'SIM: расові пасивки';

/** The preset of the fixture, with the courage scale seeded */
const RULES = parseRules(DEFAULT_RULES);

const courage = (p: BattleParticipant) => scaleValue(p, 'courage', [p]).value;

const statBonuses = (abilities: Ability[]): Record<string, number> =>
    Object.fromEntries(
        abilities
            .flatMap((a) => (a.trigger.event === 'passive' ? a.effects : []))
            .flatMap((e) =>
                e.kind === 'modifyStat' && typeof e.flat === 'number'
                    ? [[e.stat, e.flat]]
                    : []
            )
    );

export async function racePassivesCheck(
    check: (name: string, ok: boolean, detail?: string) => void
) {
    console.info('\n🧬 Расові пасивки: учасник з персонажа кожної раси');
    await prisma.campaign.deleteMany({
        where: { name: RACE_PASSIVES_CAMPAIGN_NAME, dmUserId: SIM_USER.id },
    });

    const campaign = await prisma.campaign.create({
        data: {
            name: RACE_PASSIVES_CAMPAIGN_NAME,
            inviteCode: `SIMR-${Date.now()}`,
            dmUserId: SIM_USER.id,
            rules: RULES as Prisma.InputJsonObject,
        },
    });

    const campaignId = campaign.id;

    const build = async (name: string, data: Record<string, unknown>) => {
        await prisma.race.create({
            data: {
                campaignId,
                name,
                ...data,
            } as Prisma.RaceUncheckedCreateInput,
        });

        const hero = await prisma.character.create({
            data: d20RowData({
                campaignId,
                type: 'player',
                controlledBy: SIM_PLAYER.id,
                name,
                class: 'Воїн',
                race: name,
                level: 5,
                strength: 10,
                dexterity: 10,
                constitution: 10,
                intelligence: 10,
                wisdom: 10,
                charisma: 10,
                armorClass: 12,
                initiative: 0,
            }),
        });

        return createBattleParticipantFromCharacter(
            { ...hero, inventory: null },
            'b1',
            ParticipantSide.ALLY,
            undefined,
            undefined,
            { rules: RULES }
        );
    };

    const base = await build('Без раси', {});

    const armor = (p: BattleParticipant) =>
        statWithModifiers(
            [p],
            p.basicInfo.id,
            'armor',
            p.combatStats.armorClass
        );

    for (const race of HEROES.rows('races')) {
        const name = String(race.name);

        const p = await build(name, {
            passiveAbility: race.passiveAbility as Prisma.InputJsonValue,
            abilities: race.abilities as Prisma.InputJsonValue,
        });

        const bonuses = statBonuses(race.abilities as Ability[]);

        const keys = [
            'strength',
            'dexterity',
            'constitution',
            'intelligence',
            'wisdom',
            'charisma',
        ] as const;

        check(
            `${name}: бонуси характеристик у учаснику`,
            keys.every(
                (k) => p.abilities[k] - base.abilities[k] === (bonuses[k] ?? 0)
            ),
            keys.map((k) => p.abilities[k] - base.abilities[k]).join('/')
        );

        if (race.slug === 'dwarves')
            check(
                'Гноми: AC +1',
                armor(p) === armor(base) + 1,
                `${armor(base)} → ${armor(p)}`
            );

        if (race.slug === 'demons')
            check(
                'Демони: опір вогню 50 %',
                applyResistance(p, 20, 'fire', { rules: DEFAULT_RULES })
                    .finalDamage === 10
            );

        if (race.slug === 'necromancers')
            check(
                'Некроманти: мораль завжди 0, імунітет до отрути',
                hasImmunity(p, 'poison') &&
                    courage({
                        ...p,
                        battleData: {
                            ...p.battleData,
                            scales: { courage: { value: -2, min: -3, max: 3 } },
                        },
                    }) === 0
            );

        if (race.slug === 'mages')
            check(
                'Маги: опір шкоді заклять 15 %',
                applyResistance(p, 20, 'magic', {
                    rules: DEFAULT_RULES,
                    fromSpell: true,
                }).finalDamage === 17
            );

        if (race.slug === 'elves')
            check(
                'Ельфи: +1 до влучання всіх атак',
                collectModifiers([p], p.basicInfo.id, { stat: 'attackBonus' })
                    .flat === 1
            );

        if (race.slug === 'humans')
            check(
                'Люди: +1 мораль союзникам на 2 раунди на старті',
                courage(
                    runAbilities(
                        [p],
                        { type: 'battleStart' },
                        { round: 1, rng: () => 0.5, rules: RULES }
                    ).participants[0]
                ) === 1
            );
    }
}
