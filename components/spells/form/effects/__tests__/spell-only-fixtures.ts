const FEAR_CAST = {
    targeting: { kind: 'enemy', range: 30 },
    resolution: { kind: 'attack' },
    dice: 2,
    dieSides: 8,
    addAbilityMod: true,
    anchorMarkId: 'reactionAnchor',
    perObjectFeet: 10,
    auto: { on: 'attackAgainstMarked' },
    effects: [
        {
            kind: 'dealDamage',
            damageType: 'lightning',
            amount: { spellRoll: 100 },
        },
    ],
};

const TRIGGER = {
    save: { ability: 'charisma' },
    effects: [
        { kind: 'applyCondition', condition: 'prone', duration: { rounds: 1 } },
    ],
};

export interface Fixture {
    effect: Record<string, unknown>;
    edit?: { id: string; value: string; patch: Record<string, unknown> };
}

export const SPELL_ONLY_FIXTURES: Record<string, Fixture> = {
    grantCast: {
        effect: {
            kind: 'grantCast',
            label: 'Bite',
            cost: 'reaction',
            uses: 2,
            duration: { rounds: 10 },
            target: 'eventTarget',
            cast: FEAR_CAST,
        },
        edit: {
            id: 'cast.dice',
            value: '3',
            patch: { cast: { ...FEAR_CAST, dice: 3 } },
        },
    },
    hitRider: {
        effect: {
            kind: 'hitRider',
            attackKind: 'melee',
            extraDice: '1d6',
            damageType: 'force',
            charges: 3,
            consumeOnMiss: true,
            expireAtTurnEnd: true,
            duration: { rounds: 1 },
            save: {
                ability: 'strength',
                onFail: [{ kind: 'push', feet: 10, from: 'caster' }],
            },
        },
        edit: { id: 'charges', value: '4', patch: { charges: 4 } },
    },
    grantAbility: {
        effect: {
            kind: 'grantAbility',
            target: 'targets',
            duration: { rounds: 10 },
            useCasterDc: true,
            ability: {
                id: 'granted',
                name: 'Granted',
                trigger: { event: 'turnEnd' },
                save: { ability: 'wisdom', dc: 12 },
                effects: [{ kind: 'note', text: 'Extra' }],
            },
        },
        edit: {
            id: 'duration',
            value: '5',
            patch: { duration: { rounds: 5 } },
        },
    },
    anchoredZone: {
        effect: {
            kind: 'anchoredZone',
            radiusFeet: 20,
            side: 'enemies',
            excludeBearer: true,
            endsWhenStartOutside: true,
            duration: { rounds: 10 },
            onEnter: TRIGGER,
            onTurnStart: { save: { ability: 'charisma' }, effects: [] },
        },
        edit: { id: 'radiusFeet', value: '25', patch: { radiusFeet: 25 } },
    },
    summonInline: {
        effect: {
            kind: 'summonInline',
            name: 'Guard',
            size: 'medium',
            ac: 'spellDc',
            hp: null,
            count: 2,
            upcastEvery: 2,
            attacks: [
                {
                    name: 'Spear',
                    attackBonus: 5,
                    damageDice: '1d8',
                    damageType: 'piercing',
                    range: '10 ft',
                },
            ],
            aura: {
                radiusFeet: 10,
                side: 'enemies',
                onEnter: TRIGGER,
                onTurnStart: {
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'prone',
                            duration: { rounds: 1 },
                        },
                    ],
                },
            },
            duration: { rounds: 10 },
        },
        edit: { id: 'count', value: '3', patch: { count: 3 } },
    },
    naturalWeapon: {
        effect: {
            kind: 'naturalWeapon',
            attack: {
                name: 'Claws',
                attackBonus: 5,
                damageDice: '1d6',
                damageType: 'slashing',
                ability: 'spellcasting',
                magical: true,
            },
            target: 'self',
            duration: { rounds: 10 },
        },
        edit: {
            id: 'duration',
            value: '5',
            patch: { duration: { rounds: 5 } },
        },
    },
    weaponOverride: {
        effect: {
            kind: 'weaponOverride',
            target: 'targets',
            appliesTo: 'melee',
            ability: 'spellcasting',
            die: '1d8',
            duration: { rounds: 10 },
        },
        edit: {
            id: 'duration',
            value: '5',
            patch: { duration: { rounds: 5 } },
        },
    },
    transform: {
        effect: {
            kind: 'transform',
            unitId: 'u1',
            revertAtZero: true,
            duration: { rounds: 10 },
        },
        edit: {
            id: 'duration',
            value: '5',
            patch: { duration: { rounds: 5 } },
        },
    },
    inputDice: {
        effect: { kind: 'inputDice', label: 'Dice', max: 20 },
        edit: { id: 'max', value: '10', patch: { max: 10 } },
    },
    createTerrain: {
        effect: {
            kind: 'createTerrain',
            terrain: 'wall',
            shape: 'line',
            cells: 4,
            rounds: 10,
        },
        edit: { id: 'cells', value: '6', patch: { cells: 6 } },
    },
    moveSummon: {
        effect: { kind: 'moveSummon', feet: 30 },
        edit: { id: 'feet', value: '40', patch: { feet: 40 } },
    },
    grantSpell: {
        effect: {
            kind: 'grantSpell',
            maxLevel: 3,
            duration: { rounds: 1 },
        },
        edit: { id: 'maxLevel', value: '4', patch: { maxLevel: 4 } },
    },
    burst: {
        effect: {
            kind: 'burst',
            radiusFeet: 5,
            dice: '2d6',
            upcastDice: 1,
            trigger: {
                save: { ability: 'dexterity' },
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'cold',
                    },
                ],
            },
        },
        edit: { id: 'radiusFeet', value: '10', patch: { radiusFeet: 10 } },
    },
    phantom: { effect: { kind: 'phantom' } },
    interruptCast: { effect: { kind: 'interruptCast' } },
    askDm: { effect: { kind: 'askDm' } },
    revealFog: {
        effect: { kind: 'revealFog', radiusFeet: 30, rounds: 10, at: 'aim' },
        edit: { id: 'at', value: 'caster', patch: { at: 'caster' } },
    },
    remoteSensor: {
        effect: { kind: 'remoteSensor', rounds: 10, at: 'aim' },
        edit: { id: 'at', value: 'target', patch: { at: 'target' } },
    },
    showTokens: {
        effect: {
            kind: 'showTokens',
            radiusFeet: 30,
            rounds: 10,
            at: 'caster',
        },
        edit: { id: 'at', value: 'aim', patch: { at: 'aim' } },
    },
    setWeather: {
        effect: { kind: 'setWeather', weather: 'rain' },
        edit: { id: 'weather', value: 'clear', patch: { weather: 'clear' } },
    },
    disperseZones: {
        effect: { kind: 'disperseZones', tag: 'gas', radiusFeet: 15, at: 'aim' },
        edit: { id: 'at', value: 'caster', patch: { at: 'caster' } },
    },
    worldTravel: {
        effect: { kind: 'worldTravel', companions: 2 },
        edit: { id: 'companions', value: '5', patch: { companions: 5 } },
    },
    sheetEffect: {
        effect: {
            kind: 'sheetEffect',
            duration: { amount: 1, unit: 'hour' },
        },
        edit: {
            id: 'duration.amount',
            value: '8',
            patch: { duration: { amount: 8, unit: 'hour' } },
        },
    },
    suppressConditions: {
        effect: {
            kind: 'suppressConditions',
            conditions: ['charmed'],
            rounds: 10,
        },
    },
    moveSelf: { effect: { kind: 'moveSelf', to: 'adjacentToTarget' } },
    teleportSelf: { effect: { kind: 'teleportSelf' } },
    chooseOne: {
        effect: {
            kind: 'chooseOne',
            options: [
                { kind: 'heal', amount: { spellRoll: 100 } },
                {
                    kind: 'dealDamage',
                    amount: { spellRoll: 100 },
                    damageType: 'radiant',
                },
            ],
        },
    },
    dealDamage: {
        effect: {
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType: 'force',
            byDistance: [
                { maxFeet: 30, dice: '4d6' },
                { maxFeet: 60, dice: '2d6' },
            ],
            delayIfBeyond: { feet: 30, perRoundFeet: 30 },
        },
        edit: {
            id: 'delayIfBeyond.feet',
            value: '40',
            patch: { delayIfBeyond: { feet: 40, perRoundFeet: 30 } },
        },
    },
};
