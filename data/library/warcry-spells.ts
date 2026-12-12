import { rageMark } from './orc-rage';
import type { LibrarySpell } from './types';

import type { Effect } from '@/lib/utils/abilities/schema';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';

// Level 0 needs no spell slot and the tree's school ladder never grants it; a warcry is learned only from its own skill.
const SCHOOL = 'Особисті';

type Definition = LibrarySpell['definition'];

const f = (formula: string) => ({ formula });

const rounds = (n: number) => ({ rounds: n });

// Rung k (1-based) fades after warcry_power + 4 - k rounds, i.e. [4,3,2] / [5,4,3] / [6,5,4] like the rage ladder.
const rage = (rungs: number): Effect[] =>
    Array.from({ length: rungs }, (_, k) =>
        rageMark(k + 1, f(`warcry_power + ${3 - k}`))
    );

const stat = (
    s: 'speed' | 'attackBonus' | 'morale' | 'initiative',
    formula: string,
    n: number
): Effect => ({
    kind: 'modifyStat',
    stat: s,
    flat: f(formula),
    duration: rounds(n),
});

const bonusAction = (
    targeting: SpellDefinition['targeting'],
    effects: Definition['effects'],
    limits: NonNullable<Definition['casting']>['limits'],
    over: Partial<Definition> = {}
): Definition => ({
    dice: 0,
    cost: 'bonusAction',
    casting: { limits },
    targeting,
    resolution: { kind: 'auto' },
    effects,
    ...over,
});

export const WARCRY_SPELLS: LibrarySpell[] = [
    {
        key: 'call-of-blood',
        iconKey: 'warcry-call-of-blood',
        name: 'Поклик крові',
        school: SCHOOL,
        level: 0,
        description:
            'Лише для орків-героїв, що вивчили скіл гілки «Кличі». Бонусна дія, раз на 2 раунди: герой отримує Лють I на 4 / 5 / 6 раундів (за рівнем гілки). Інших ефектів немає.',
        appearanceDescription:
            'Орк розрізає долоню об ікло й змащує кров по обличчю. Запах заліза накриває табір, і всі, хто поруч, відчувають, як у скронях починають бити барабани.',
        definition: bonusAction({ kind: 'self' }, rage(1), {
            cooldownRounds: 2,
        }),
        raceModifiers: [],
    },
    {
        key: 'rallying-cry',
        iconKey: 'warcry-rallying-cry',
        name: 'Згуртувальний клич',
        school: SCHOOL,
        level: 0,
        description:
            'Лише для орків-героїв, що вивчили скіл гілки «Кличі». Бонусна дія, 2 рази за бій: усі союзники завдають +10 / +13 / +16 % шкоди (за рівнем гілки) і мають мораль +1 (на 3 рівні +2) протягом 2 раундів; герой отримує Лють I.',
        appearanceDescription:
            'Герой здіймає зброю над головою й ревить ім’я свого клану. Рев котиться шеренгами, і втомлені воїни випрямляються, наче їм ляснули по спині розпеченим залізом.',
        definition: bonusAction(
            { kind: 'allAllies' },
            [
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    percent: f('7 + 3 * warcry_power'),
                    duration: rounds(2),
                },
                stat('morale', '1 + floor(warcry_power / 3)', 2),
                ...rage(1),
            ],
            { perBattle: 2 }
        ),
        raceModifiers: [],
    },
    {
        key: 'fear-my-roar',
        iconKey: 'warcry-fear-my-roar',
        name: 'Страх мого реву',
        school: SCHOOL,
        level: 0,
        description:
            'Лише для орків-героїв, що вивчили скіл гілки «Кличі». Бонусна дія, раз на 3 раунди: ворог робить рятівний кидок Мудрості; при провалі тікає від героя й втрачає 3 / 4 / 5 до ініціативи на 2 раунди (за рівнем гілки). Герой отримує Лють I–II.',
        appearanceDescription:
            'Рев виривається з горла героя низьким, звіриним гуркотом, від якого дзвенить сталь на портупеях. Ворог, що дивився йому в очі, раптом згадує, де лишив дім, і біжить.',
        definition: bonusAction(
            { kind: 'enemy', range: 60 },
            [
                {
                    kind: 'grantAbility',
                    target: 'targets',
                    duration: rounds(1),
                    ability: {
                        id: 'fear-my-roar-flee',
                        name: 'Страх мого реву',
                        trigger: { event: 'turnStart' },
                        effects: [
                            {
                                kind: 'forcedAction',
                                action: 'flee',
                                target: 'self',
                            },
                        ],
                    },
                },
                stat('initiative', '0 - 2 - warcry_power', 2),
                ...rage(2),
            ],
            { cooldownRounds: 3 },
            { resolution: { kind: 'save', ability: 'wisdom', onSuccess: 'none' } }
        ),
        raceModifiers: [],
    },
    {
        key: 'word-of-the-chief',
        iconKey: 'warcry-word-of-the-chief',
        name: 'Слово вождя',
        school: SCHOOL,
        level: 0,
        description:
            'Лише для орків-героїв, що вивчили скіл гілки «Кличі». Бонусна дія, раз на 2 раунди: герой б’є союзника (шкода (1d6 + 1 за кожні 3 рівні героя) × 90 / 80 / 70 % за рівнем гілки), і той отримує додаткову атаку та +2 / +4 / +6 до ініціативи на 2 раунди. Герой отримує Лють I–II.',
        appearanceDescription:
            'Вождь рявкає наказ і б’є воїна по плечу так, що той хитається. Але в очах воїна вже горить інше світло: він розвертається й кидається в бій на подих швидше за решту.',
        definition: bonusAction(
            { kind: 'ally', range: 60 },
            [
                {
                    kind: 'dealDamage',
                    amount: { spellRoll: f('100 - 10 * warcry_power') },
                    damageType: 'bludgeoning',
                },
                {
                    kind: 'grantAction',
                    extraActions: 1,
                    only: ['attack1'],
                },
                stat('initiative', '2 * warcry_power', 2),
                ...rage(2),
            ],
            { cooldownRounds: 2 },
            { dice: 1 }
        ),
        raceModifiers: [],
    },
    {
        key: 'battlecry',
        iconKey: 'warcry-battlecry',
        name: 'Бойовий клич',
        school: SCHOOL,
        level: 0,
        description:
            'Лише для орків-героїв, що вивчили скіл гілки «Кличі». Бонусна дія, раз за бій: усі союзники отримують +2 / +3 / +4 до кидків атаки й +5 фт до швидкості (+10 фт на 3 рівні гілки) на 1 раунд; герой отримує Лють I–III.',
        appearanceDescription:
            'Герой вдаряє мечем по щиту, і цей дзвін підхоплюють сотні глоток. Орда рушає як одне велетенське тіло, а вітер у спину здається власним подихом полку.',
        definition: bonusAction(
            { kind: 'allAllies' },
            [
                stat('attackBonus', '1 + warcry_power', 1),
                stat('speed', '5 + 5 * floor(warcry_power / 3)', 1),
                ...rage(3),
            ],
            { perBattle: 1 }
        ),
        raceModifiers: [],
    },
    {
        key: 'hordes-anger',
        iconKey: 'warcry-hordes-anger',
        name: 'Гнів орди',
        school: SCHOOL,
        level: 0,
        description:
            'Лише для орків-героїв, що вивчили скіл гілки «Кличі». Бонусна дія, раз за бій: ворог отримує магічну шкоду силою, що дорівнює кількості живих союзників героя на полі, помноженій на 2 / 3 / 4 (за рівнем гілки). Герой отримує Лють I–III.',
        appearanceDescription:
            'Усі голоси орди зливаються в один, і цей звук має вагу. Ворога, на якого герой вказує мечем, придавлює до землі невидимою долонею завбільшки з усе військо.',
        definition: bonusAction(
            { kind: 'enemy', range: 120 },
            [
                {
                    kind: 'dealDamage',
                    amount: f('allies_on_field * (1 + warcry_power)'),
                    damageType: 'force',
                },
                ...rage(3),
            ],
            { perBattle: 1 }
        ),
        raceModifiers: [],
    },
];
