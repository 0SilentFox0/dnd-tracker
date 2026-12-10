import {
    ORC_ABSOLUTE,
    ORC_BERSERK,
    type OrcLevelParams,
    type OrcNames,
} from './orc-rage';

const ROMAN = ['I', 'II', 'III'] as const;

const upTo = (n: number) => (n === 1 ? 'Лють I' : `Лють I–${ROMAN[n - 1]}`);

export const UK_ORC_NAMES: OrcNames = {
    rung: ['Лють I', 'Лють II', 'Лють III'],
    bonus: ['Лють I: Дикість', 'Лють II: Жага крові', 'Лють III: Шаленство'],
    rally: 'Згуртувальний рев',
    howl: 'Жахливе виття',
    berserk: 'Рев берсерка',
    absoluteStart: 'Абсолютна лють',
    absoluteFrenzy: 'Абсолютна лють: шаленство',
};

export function ukWarcriesDescription(p: OrcLevelParams): string {
    const parts = [
        `Бонусна дія, 2 рази за бій — Згуртувальний рев: союзники завдають +${p.rallyPercent} % шкоди на 2 раунди, герой отримує ${upTo(p.rallyRungs)}.`,
    ];

    if (p.hasHowl)
        parts.push(
            `Бонусна дія, раз на 3 раунди — Жахливе виття: мораль усіх ворогів ${p.howlMorale}, герой отримує ${upTo(p.howlRungs)}.`
        );

    if (p.hasBerserk)
        parts.push(
            `Бонусна дія, 1 раз за бій — Рев берсерка: ближня шкода героя +${ORC_BERSERK.melee} % і опір усій шкоді ${ORC_BERSERK.resistance} % на ${ORC_BERSERK.rounds} раунди, герой отримує ${upTo(3)}.`
        );

    const [r1, r2, r3] = p.rungRounds;

    parts.push(
        `Кривава лють: кожне влучання героя і кожен убитий армією ворог піднімає лють на один ступінь (I, II, III); ступені гаснуть через ${r1}, ${r2} і ${r3} раунди. Лють I: ближня шкода армії +${p.meleeBonus} %. Лють II: атака армії +${p.attackBonus}. Лють III: шкода армії +${p.allBonus} %.`
    );

    return parts.join(' ');
}

export const UK_ORC_ULTIMATE_DESCRIPTION = `На початку бою герой отримує Лють I–II на ${ORC_ABSOLUTE.markRounds[0]} і ${ORC_ABSOLUTE.markRounds[1]} раунди. Поки діє Лють III, уся армія вражає критично на 19–20 і завдає +${ORC_ABSOLUTE.damage} % шкоди.`;

export const UK_ORC_WARCRY_APPEARANCE = [
    'Герой закидає голову й ревить, і цей рик котиться полем, мов обвал у горах. Воїни за його спиною вишкірюють зуби, кров стукає у скронях, і страх забувається.',
    'Другий клич відгукується на перший: нижчий і страшніший, виття звіра, що почув запах здобичі. Ворожі щити тремтять, а орда рушає вперед із червоною пеленою люті в очах.',
    "Рик героя стає бойовою піснею всієї орди. Жили на його руках набрякають, як линви, ікла блищать, і на мить уся армія б'ється як єдиний осатанілий звір, що не відчуває болю.",
] as const;

export const UK_ORC_ULTIMATE_APPEARANCE =
    'Коли лунає ріг, орда вже наполовину божевільна від люті. Кожен удар підживлює вогонь, поки армія перестає бачити ворогів і бачить лише цілі, а навіть подряпина знаходить щілину в обладунку.';
