import { ORC_LEVEL_ICONS } from './orc-rage';
import type { LibraryBranch, LibrarySkill } from './types';

import type { Ability } from '@/lib/utils/abilities/schema';

export const SUPPRESSION_RADIUS_CELLS = 3;

const LEVEL_KEYS = ['basic', 'advanced', 'expert'] as const;

const LEVEL_TEXT = [
    {
        prefix: 'Базове',
        replaces: '',
        appearance:
            'Шаман лише вчиться глушити чужий шепіт: кілька кроків довкола нього слова заклять вимовляються важче, ніж звичайно.',
    },
    {
        prefix: 'Просунуте',
        replaces: ' (замінює Базове приглушення)',
        appearance:
            'Тиша довкола героя густішає, і чужі формули починають збиватися на півслові, лишаючи на язиці лише присмак попелу.',
    },
    {
        prefix: 'Експертне',
        replaces: ' (замінює Просунуте приглушення)',
        appearance:
            'Навколо героя утворюється мовчазна пустка, де магія не народжується, а вмирає, ледве торкнувшись повітря.',
    },
] as const;

interface School {
    slug: string;
    school: string;
    genitive: string;
    color: string;
    appearance: string;
}

const SCHOOLS: School[] = [
    {
        slug: 'light',
        school: 'Світло',
        genitive: 'Світла',
        color: '#e8c547',
        appearance:
            'Золоті промені гаснуть, не діставшись ворога, а благословення розсипаються пилом.',
    },
    {
        slug: 'dark',
        school: 'Темрява',
        genitive: 'Темряви',
        color: '#5b3a7a',
        appearance:
            'Тіні відповзають від героя, наче злякані собаки, і прокляття гаснуть, не знайшовши цілі.',
    },
    {
        slug: 'chaos',
        school: 'Хаос',
        genitive: 'Хаосу',
        color: '#d4561e',
        appearance:
            'Полум’я й блискавки змертвіло осідають на землю, так і не набравши сили.',
    },
    {
        slug: 'nature',
        school: 'Природа',
        genitive: 'Природи',
        color: '#6b8e23',
        appearance:
            'Коріння в’яне, не встигнувши вирватися з-під землі, а рій розсипається, ледь долетівши до героя.',
    },
];

function levelSkill(school: School, index: number, key: string): LibrarySkill {
    const percent = 10 * (index + 1);

    const text = LEVEL_TEXT[index];

    const name = `${text.prefix} приглушення ${school.genitive}`;

    const ability: Ability = {
        id: key,
        name,
        trigger: { event: 'passive' },
        params: { auraRadius: SUPPRESSION_RADIUS_CELLS },
        effects: [
            {
                kind: 'damageBonus',
                filter: { kind: 'magic', school: school.school },
                percent: -percent,
                target: 'nearbyEnemies',
            },
        ],
    };

    return {
        key,
        iconKey: ORC_LEVEL_ICONS[index],
        name,
        description: `Аура: вороги в радіусі ${SUPPRESSION_RADIUS_CELLS} клітинок, що кастують заклинання школи «${school.school}», приглушені на ${percent} %${text.replaces}. Кожен такий каст — підкидання монети: орел — заклинання слабшає на ${percent} % (шкода, лікування, сила й тривалість баффів і дебафів, шкода й лікування за раунд), решка — каст спалює один додатковий слот того ж рівня (немає слота чи каст без слотів — заклинання слабшає). Не зменшуються призвані істоти, мораль, тимчасові HP, відштовхування, додаткові дії, знімання ефектів і все, що не має ні числа, ні тривалості.`,
        appearanceDescription: `${text.appearance} ${school.appearance}`,
        abilities: [ability],
    };
}

function suppressionBranch(school: School): LibraryBranch {
    const key = `suppression-${school.slug}`;

    return {
        key,
        name: `Приглушення ${school.genitive}`,
        iconKey: 'defense',
        color: school.color,
        description: `Аура героя-орка проти магії школи «${school.school}»: вороги в радіусі ${SUPPRESSION_RADIUS_CELLS} клітинок, що кастують її заклинання, приглушені на 10 / 20 / 30 % (найвищий вивчений рівень замінює нижчі). Кожен каст — монета: орел — заклинання слабшає, решка — каст спалює ще один слот того ж рівня. Внутрішніх кіл немає.`,
        appearanceDescription:
            'Орки не вміють читати руни, зате вміють їх ламати: простий воїн із тотемом у руці заглушає чужу магію так, як гуркіт барабанів глушить пісню.',
        levels: LEVEL_KEYS.map((level, i) =>
            levelSkill(school, i, `${key}-${level}`)
        ),
        slots: [[], [], []],
        spares: [],
    };
}

export const SUPPRESSION_BRANCHES: LibraryBranch[] =
    SCHOOLS.map(suppressionBranch);
