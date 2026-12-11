import type { Ability } from '@/lib/utils/abilities/schema';

const passive = { event: 'passive' } as const;

const onHit = { event: 'hit', role: 'attacker' } as const;

export const note = (id: string, name: string, text: string): Ability => ({
    id,
    name,
    description: `${text} (Без ігрового ефекту: застосовує майстер гри.)`,
    trigger: passive,
    effects: [{ kind: 'note', text }],
});

/** Book trait "after a Dash toward an enemy: bonus melee attack, +N damage, +N AC until the next turn"; the bonus attack is not modelled. */
export const boilingBlood = (bonus: number): Ability => ({
    id: 'unit-boiling-blood',
    name: 'Кипляча кров',
    description: `Після добровільного руху в свій хід: +${bonus} до шкоди ближнього бою та +${bonus} до КД на 1 раунд.`,
    trigger: { event: 'moved', cause: 'voluntary' },
    limits: { perTurn: 1 },
    effects: [
        {
            kind: 'damageBonus',
            filter: { kind: 'melee' },
            flat: bonus,
            duration: { rounds: 1 },
            target: 'self',
        },
        {
            kind: 'modifyStat',
            stat: 'armor',
            flat: bonus,
            duration: { rounds: 1 },
            target: 'self',
        },
    ],
});

export const allyDownRage = (): Ability => ({
    id: 'unit-ally-down-rage',
    name: 'Лють (раз за бій)',
    description:
        'Коли гине союзник, юніт атакує з перевагою протягом 2 раундів.',
    trigger: { event: 'kill', role: 'victimSide' },
    limits: { perBattle: 1 },
    effects: [
        {
            kind: 'flag',
            flag: 'advantage',
            attackKind: 'all',
            duration: { rounds: 2 },
            target: 'self',
        },
    ],
});

export const noStepBack = (): Ability => ({
    id: 'unit-no-step-back',
    name: 'Ні кроку назад',
    description: 'Перевага на рятівні кидки проти чарів і страху.',
    trigger: passive,
    effects: [
        {
            kind: 'flag',
            flag: 'saveAdvantage',
            abilities: 'all',
            vsConditions: ['charmed', 'frightened'],
        },
    ],
});

export const knockdown = (name: string, chance: number): Ability => ({
    id: 'unit-knockdown',
    name,
    description: `Влучання в ближньому бою з шансом ${chance} % збиває ціль з ніг на 1 раунд.`,
    trigger: { ...onHit, attackKind: 'melee' },
    limits: { chance },
    effects: [
        {
            kind: 'applyCondition',
            condition: 'prone',
            duration: { rounds: 1 },
            target: 'eventTarget',
        },
    ],
});

export const disengageAlways = (): Ability => ({
    id: 'unit-maneuvering',
    name: 'Маневрування',
    description:
        'Відхід без провокування атак (як бонусна дія «Відступ»).',
    trigger: passive,
    effects: [
        { kind: 'flag', flag: 'cunningAction', actions: ['disengage'] },
    ],
});

export const ambushHide = (): Ability => ({
    id: 'unit-ambush',
    name: 'Засідка',
    description: 'Бонусна дія «Сховатися».',
    trigger: passive,
    effects: [{ kind: 'flag', flag: 'cunningAction', actions: ['hide'] }],
});

export const spellSpoil = (percent: number): Ability => ({
    id: 'unit-spell-spoil',
    name: 'Псування магії',
    description: `Отримує на ${percent} % менше шкоди від заклять: чаклун псує чужу магію.`,
    trigger: passive,
    effects: [
        { kind: 'flag', flag: 'resistance', damageType: 'spell', percent },
    ],
});

export const interception = (bonus: number): Ability => ({
    id: 'unit-interception',
    name: 'Перехоплення',
    description: `Реакція: коли по союзнику поруч влучає атака, його КД проти неї зростає на ${bonus}.`,
    trigger: { event: 'reaction', on: 'hitAgainst', whose: 'ally', rangeFt: 5 },
    effects: [
        {
            kind: 'modifyStat',
            stat: 'armor',
            flat: bonus,
            target: 'eventTarget',
        },
    ],
});

export const parry = (bonus: number): Ability => ({
    id: 'unit-parry',
    name: 'Парирування',
    description: `Реакція: +${bonus} до КД проти однієї атаки ближнього бою.`,
    trigger: { event: 'reaction', on: 'hitAgainst', attackKind: 'melee' },
    effects: [{ kind: 'modifyStat', stat: 'armor', flat: bonus }],
});

export const martialAdvantage = (dice: string): Ability => ({
    id: 'unit-martial-advantage',
    name: 'Військова перевага',
    description: `Раз за хід: +${dice} шкоди, якщо поруч із ціллю є союзник.`,
    trigger: { event: 'attack', phase: 'before', role: 'attacker' },
    condition: { type: 'allyAdjacent' },
    limits: { perTurn: 1 },
    effects: [{ kind: 'damageBonus', filter: { kind: 'all' }, roll: dice }],
});

export const commanderExample = (): Ability => ({
    id: 'unit-commander-example',
    name: 'Приклад командира',
    description: 'Першого раунду швидкість +30 фт.',
    trigger: { event: 'battleStart' },
    effects: [
        {
            kind: 'modifyStat',
            stat: 'speed',
            flat: 30,
            duration: { rounds: 1 },
            target: 'self',
        },
    ],
});

export const leadership = (): Ability => ({
    id: 'unit-leadership',
    name: 'Лідерство',
    description:
        'Бонусна дія, раз за бій: союзники додають 1d4 до атак і рятівних кидків на 3 раунди.',
    trigger: { event: 'bonusAction' },
    limits: { perBattle: 1 },
    effects: [
        {
            kind: 'modifyStat',
            stat: 'attackBonus',
            roll: '1d4',
            duration: { rounds: 3 },
            target: 'allAllies',
        },
        {
            kind: 'modifyStat',
            stat: 'savingThrow',
            roll: '1d4',
            duration: { rounds: 3 },
            target: 'allAllies',
        },
    ],
});

/** The book also deals 3 psychic damage to the ordered ally; a damaging effect on `eventTarget` makes the ability enemy-only, so it is dropped. */
export const warOrder = (): Ability => ({
    id: 'unit-war-order',
    name: 'Наказ',
    description:
        'Бонусна дія: союзник додає 1d6 до кидків атаки до кінця наступного ходу.',
    trigger: { event: 'bonusAction' },
    effects: [
        {
            kind: 'modifyStat',
            stat: 'attackBonus',
            roll: '1d6',
            duration: { rounds: 1 },
            target: 'eventTarget',
        },
    ],
});

export const frighteningStrike = (dc: number): Ability => ({
    id: 'unit-frightening-strike',
    name: 'Залякування',
    description: `Раз за раунд: влучання змушує ціль пройти Мудрість Сл ${dc}, інакше вона налякана на 1 раунд.`,
    trigger: onHit,
    limits: { perRound: 1 },
    save: { ability: 'wisdom', dc },
    effects: [
        {
            kind: 'applyCondition',
            condition: 'frightened',
            duration: { rounds: 1 },
            target: 'eventTarget',
        },
    ],
});

export const execution = (dice: string): Ability => ({
    id: 'unit-execution',
    name: 'Страта',
    description: `+${dice} шкоди по наляканих цілях.`,
    trigger: { event: 'attack', phase: 'before', role: 'attacker' },
    condition: { type: 'targetHasCondition', condition: 'frightened' },
    effects: [{ kind: 'damageBonus', filter: { kind: 'all' }, roll: dice }],
});

export const fortitude = (amount: number): Ability => ({
    id: 'unit-fortitude',
    name: 'Стійкість',
    description: `Перший удар за хід зменшується на ${amount}.`,
    trigger: passive,
    effects: [
        { kind: 'flag', flag: 'damageReduction', amount, perTurn: 1 },
    ],
});

export const sacrifice = (): Ability => ({
    id: 'unit-sacrifice',
    name: 'Жертва',
    description:
        'Добивши ціль у свій хід, атакує з перевагою до кінця наступного ходу.',
    trigger: { event: 'kill', role: 'killer' },
    effects: [
        {
            kind: 'flag',
            flag: 'advantage',
            attackKind: 'all',
            duration: { rounds: 1 },
            target: 'self',
        },
    ],
});

export const skyWrath = (): Ability => ({
    id: 'unit-sky-wrath',
    name: 'Гнів неба',
    description:
        'Дія, перезарядка 3 раунди: удар блискавок по трьох цілях, 130 % шкоди атаки.',
    trigger: { event: 'action' },
    limits: { cooldownRounds: 3 },
    maxTargets: 3,
    effects: [
        {
            kind: 'dealDamage',
            amount: { percentOf: 'ownerAttack', value: 130 },
            damageType: 'lightning',
            target: 'eventTarget',
        },
    ],
});

export const exhaust = (): Ability => ({
    id: 'unit-exhaust',
    name: 'Виснаження',
    description: 'Влучання: шкода цілі знижена на 15 % на 2 раунди.',
    trigger: onHit,
    effects: [
        {
            kind: 'damageBonus',
            filter: { kind: 'all' },
            percent: -15,
            duration: { rounds: 2 },
            target: 'eventTarget',
        },
    ],
});

export const grab = (chance: number, dc: number): Ability => ({
    id: 'unit-grab',
    name: 'Хапання',
    description: `Влучання з шансом ${chance} % схоплює ціль на 2 раунди (звільнення Сл ${dc}).`,
    trigger: onHit,
    limits: { chance },
    effects: [
        {
            kind: 'applyCondition',
            condition: 'grappled',
            duration: { rounds: 2 },
            escapeDc: dc,
            target: 'eventTarget',
        },
    ],
});

export const wingBuffet = (dc: number): Ability => ({
    id: 'unit-wing-buffet',
    name: 'Крила',
    description: `Дія, перезарядка 3 раунди: вороги проходять Силу Сл ${dc}, інакше збиті з ніг на 1 раунд.`,
    trigger: { event: 'action' },
    limits: { cooldownRounds: 3 },
    save: { ability: 'strength', dc },
    effects: [
        {
            kind: 'applyCondition',
            condition: 'prone',
            duration: { rounds: 1 },
            target: 'allEnemies',
        },
    ],
});

export const poisonImmune = (): Ability => ({
    id: 'unit-poison-immune',
    name: 'Імунітет до отрути',
    description: 'Імунітет до шкоди отрутою й стану «Отруєний».',
    trigger: passive,
    effects: [
        { kind: 'flag', flag: 'resistance', damageType: 'poison', percent: 100 },
        { kind: 'flag', flag: 'conditionImmunity', conditions: ['poisoned'] },
    ],
});

export const lightningBreath = (): Ability => ({
    id: 'unit-lightning-breath',
    name: 'Електричний подих',
    description:
        'Дія, перезарядка 2 раунди: блискавка по трьох цілях, 150 % шкоди атаки.',
    trigger: { event: 'action' },
    limits: { cooldownRounds: 2 },
    maxTargets: 3,
    effects: [
        {
            kind: 'dealDamage',
            amount: { percentOf: 'ownerAttack', value: 150 },
            damageType: 'lightning',
            target: 'eventTarget',
        },
    ],
});

export const corpseFeast = (dc: number): Ability => ({
    id: 'unit-corpse-feast',
    name: 'Поїдання трупа',
    description: `Дія, раз за бій: вороги проходять Мудрість Сл ${dc}, інакше налякані на 2 раунди.`,
    trigger: { event: 'action' },
    limits: { perBattle: 1 },
    save: { ability: 'wisdom', dc },
    effects: [
        {
            kind: 'applyCondition',
            condition: 'frightened',
            duration: { rounds: 2 },
            target: 'allEnemies',
        },
    ],
});

export const blindsight = (range: number): Ability => ({
    id: 'unit-blindsight',
    name: 'Сліпий зір',
    description: `Бачить на ${range} фт без зору; імунітет до осліплення.`,
    trigger: passive,
    effects: [
        { kind: 'flag', flag: 'sense', sense: 'blindsight', range },
        { kind: 'flag', flag: 'conditionImmunity', conditions: ['blinded'] },
    ],
});

export const bloodFrenzy = (): Ability => ({
    id: 'unit-blood-frenzy',
    name: 'Криваве шаленство',
    description:
        'Коли ворог б’є юніта в ближньому бою, той відповідає ударом (раз за раунд): 100 % шкоди атаки.',
    trigger: { event: 'hit', role: 'target', attackKind: 'melee' },
    limits: { perRound: 1 },
    effects: [
        {
            kind: 'dealDamage',
            amount: { percentOf: 'ownerAttack', value: 100 },
            target: 'eventActor',
        },
    ],
});

export const groundSlam = (): Ability => ({
    id: 'unit-ground-slam',
    name: 'Нищівний удар',
    description:
        'Дія, перезарядка 2 раунди: до трьох цілей отримують 60 % шкоди атаки й падають з ніг на 1 раунд.',
    trigger: { event: 'action' },
    limits: { cooldownRounds: 2 },
    maxTargets: 3,
    effects: [
        {
            kind: 'dealDamage',
            amount: { percentOf: 'ownerAttack', value: 60 },
            damageType: 'bludgeoning',
            target: 'eventTarget',
        },
        {
            kind: 'applyCondition',
            condition: 'prone',
            duration: { rounds: 1 },
            target: 'eventTarget',
        },
    ],
});

/** The book eats a living Small ally; ability targeting treats damage on `eventTarget` as hostile, so it eats a fallen creature instead. */
export const devour = (healPercent: number): Ability => ({
    id: 'unit-devour',
    name: 'Пожирання',
    description: `Дія, раз за бій: пожирає полеглу істоту поруч, відновлюючи ${healPercent} % максимального HP.`,
    trigger: { event: 'action' },
    condition: { type: 'targetDead' },
    limits: { perBattle: 1 },
    effects: [
        {
            kind: 'heal',
            amount: { percentOf: 'maxHp', value: healPercent },
            target: 'self',
        },
    ],
});

export const bloodyEye = (dc: number): Ability => ({
    id: 'unit-bloody-eye',
    name: 'Криваве око',
    description: `Дія, перезарядка 2 раунди: ціль проходить Мудрість Сл ${dc}, інакше отримує 80 % шкоди атаки (психічна) і 2 раунди не відрізняє друзів від ворогів.`,
    trigger: { event: 'action' },
    limits: { cooldownRounds: 2 },
    save: { ability: 'wisdom', dc },
    effects: [
        {
            kind: 'dealDamage',
            amount: { percentOf: 'ownerAttack', value: 80 },
            damageType: 'psychic',
            target: 'eventTarget',
        },
        {
            kind: 'berserk',
            damageBonusPercent: 0,
            duration: { rounds: 2 },
            affectsHeroes: true,
            target: 'eventTarget',
        },
    ],
});
