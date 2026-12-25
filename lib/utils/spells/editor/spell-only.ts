import type { Trigger } from '@/lib/utils/abilities/schema';
import {
    SPELL_ONLY_EFFECT_KINDS,
    type SpellEffect,
} from '@/lib/utils/spells/model/schema';

export const SPELL_EFFECT_TRIGGER: Trigger = { event: 'action' };

export type SpellOnlyKind = (typeof SPELL_ONLY_EFFECT_KINDS)[number];

export type SpellOnlyEffect<K extends SpellOnlyKind = SpellOnlyKind> = Extract<
    SpellEffect,
    { kind: K }
>;

export const isSpellOnlyKind = (k: string): k is SpellOnlyKind =>
    (SPELL_ONLY_EFFECT_KINDS as readonly string[]).includes(k);

export const isSpellOnlyEffect = (e: SpellEffect): e is SpellOnlyEffect =>
    isSpellOnlyKind(e.kind);

export const SPELL_ONLY_LABEL_KEYS = Object.fromEntries(
    SPELL_ONLY_EFFECT_KINDS.map((k) => [k, `spellEffects.kinds.${k}`])
) as Record<SpellOnlyKind, string>;

const DEFAULT_TEXT = 'N';

const DEFAULTS: { [K in SpellOnlyKind]: Omit<SpellOnlyEffect<K>, 'kind'> } = {
    chooseOne: {
        options: [
            { kind: 'heal', amount: { spellRoll: 100 } },
            { kind: 'dealDamage', amount: { spellRoll: 100 } },
        ],
    },
    inputDice: { label: DEFAULT_TEXT, max: 20 },
    moveSelf: { to: 'adjacentToTarget' },
    teleportSelf: {},
    phantom: {},
    interruptCast: {},
    sheetEffect: { duration: { amount: 1, unit: 'hour' } },
    askDm: {},
    revealFog: { radiusFeet: 30, rounds: 10, at: 'aim' },
    remoteSensor: { rounds: 10, at: 'aim' },
    showTokens: { radiusFeet: 30, rounds: 10, at: 'caster' },
    setWeather: { weather: 'rain' },
    disperseZones: { tag: 'gas', radiusFeet: 15, at: 'aim' },
    worldTravel: { companions: 0 },
    createTerrain: {
        terrain: 'difficult',
        shape: 'cell',
        cells: 4,
        rounds: 10,
    },
    grantSpell: { maxLevel: 3, duration: { rounds: 1 } },
    transform: { unitId: '', revertAtZero: true, duration: { rounds: 10 } },
    naturalWeapon: {
        attack: {
            name: DEFAULT_TEXT,
            attackBonus: 4,
            damageDice: '1d6',
            damageType: 'bludgeoning',
        },
        target: 'self',
        duration: { rounds: 10 },
    },
    suppressConditions: { conditions: ['charmed'], rounds: 10 },
    weaponOverride: {
        appliesTo: 'all',
        target: 'targets',
        duration: { rounds: 10 },
    },
    grantCast: {
        label: DEFAULT_TEXT,
        cost: 'action',
        duration: { rounds: 10 },
        cast: {
            targeting: { kind: 'enemy', range: 30 },
            resolution: { kind: 'attack' },
            dice: 1,
            dieSides: 6,
            effects: [{ kind: 'dealDamage', amount: { spellRoll: 100 } }],
        },
    },
    hitRider: {
        attackKind: 'any',
        extraDice: '1d6',
        damageType: 'fire',
        charges: 1,
        duration: { rounds: 10 },
    },
    grantAbility: {
        target: 'targets',
        duration: { rounds: 10 },
        ability: {
            id: 'granted',
            name: DEFAULT_TEXT,
            trigger: { event: 'turnEnd' },
            effects: [{ kind: 'note', text: DEFAULT_TEXT }],
        },
    },
    anchoredZone: {
        radiusFeet: 10,
        side: 'enemies',
        duration: { rounds: 10 },
        onEnter: {
            effects: [{ kind: 'dealDamage', amount: { spellRoll: 100 } }],
        },
    },
    moveSummon: { feet: 30 },
    burst: {
        radiusFeet: 5,
        dice: '2d6',
        trigger: {
            save: { ability: 'dexterity' },
            effects: [
                { kind: 'dealDamage', amount: { spellRoll: 100 } },
            ],
        },
    },
    summonInline: {
        name: DEFAULT_TEXT,
        size: 'small',
        ac: 'spellDc',
        hp: null,
        count: 1,
        duration: { rounds: 10 },
    },
};

const offered = (value: unknown, offers: (word: string) => boolean): unknown =>
    Array.isArray(value)
        ? value.map((v) => offered(v, offers))
        : value === null || typeof value !== 'object'
          ? value
          : Object.fromEntries(
                Object.entries(value).flatMap(([k, v]) =>
                    offers(k) ? [[k, offered(v, offers)]] : []
                )
            );

/** `offers` leaves out of the default the parts the campaign rules have no use for */
export function newSpellOnlyEffect(
    kind: SpellOnlyKind,
    offers: (word: string) => boolean = () => true
): SpellEffect {
    return offered(
        structuredClone({ kind, ...DEFAULTS[kind] }),
        offers
    ) as SpellEffect;
}

export function pruneEmpty<T>(value: T): T {
    if (Array.isArray(value) || value === null || typeof value !== 'object')
        return value;

    const entries = Object.entries(value as Record<string, unknown>)
        .map(([k, v]) => [k, pruneEmpty(v)] as const)
        .filter(
            ([, v]) =>
                v !== undefined &&
                !(
                    v !== null &&
                    typeof v === 'object' &&
                    !Array.isArray(v) &&
                    Object.keys(v).length === 0
                )
        );

    return Object.fromEntries(entries) as T;
}
