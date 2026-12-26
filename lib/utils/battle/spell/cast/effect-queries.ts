import type { Amount, Effect } from '@/lib/utils/abilities/schema';
import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import type {
    AnchoredZoneEffect,
    BurstEffect,
    ChooseOneOption,
    GrantAbilityEffect,
    GrantCastEffect,
    GrantSpellEffect,
    HitRiderEffect,
    SpellEffect,
} from '@/lib/utils/spells/model/schema';

function amountOf(e: Effect): Amount | undefined {
    switch (e.kind) {
        case 'dealDamage':
        case 'heal':
        case 'tempHp':
            return e.amount;
        case 'dot':
            return e.damagePerRound;
        case 'hot':
            return e.healPerRound;
        default:
            return undefined;
    }
}

export const usesRoll = (e: Effect) => {
    const a = amountOf(e);

    return (
        (typeof a === 'object' && a !== null && 'spellRoll' in a) ||
        (e.kind === 'dealDamage' && !!e.byDistance)
    );
};

export const isDamageEffect = (e: Effect) =>
    e.kind === 'dealDamage' || e.kind === 'dot';

/** Can add a part to the hit; a plain `randomOf` settles its own damage in the ability engine */
export const canDealDamage = (e: Effect): boolean =>
    e.kind === 'dealDamage' ||
    ((e.kind === 'when' || (e.kind === 'randomOf' && !!e.perTarget)) &&
        !!nestedEffects(e)?.some(canDealDamage));

export const NO_TARGET_KINDS = new Set<Effect['kind']>(['note', 'summon']);

export const targetOf = (e: Effect) =>
    NO_TARGET_KINDS.has(e.kind) ? undefined : (e as { target?: string }).target;

export const isPerTarget = (e: Effect) =>
    !NO_TARGET_KINDS.has(e.kind) &&
    (targetOf(e) === undefined || targetOf(e) === 'eventTarget');

export const isPoolHeal = (e: Effect) => e.kind === 'heal' && e.pool === true;

export const readsEventDamage = (e: Effect) =>
    (e.kind === 'heal' ||
        e.kind === 'dealDamage' ||
        (e.kind === 'maxHpBoost' && e.fromDamageDealt === true)) &&
    typeof e.amount === 'object' &&
    'percentOf' in e.amount &&
    e.amount.percentOf === 'eventDamage';

/** Damage with its own dice, number or formula: a made save or a half miss scales it apart from the spell roll */
export const hasOwnDamage = (e: Effect) =>
    e.kind === 'dealDamage' && !usesRoll(e) && !readsEventDamage(e);

type ChooseOneSpellOnlyKind = Extract<
    ChooseOneOption,
    {
        kind:
            | 'grantAbility'
            | 'grantCast'
            | 'summonInline'
            | 'transform'
            | 'naturalWeapon'
            | 'weaponOverride'
            | 'suppressConditions'
            | 'setWeather'
            | 'disperseZones';
    }
>['kind'];

export const SPELL_ONLY_KINDS = new Set<string>([
    'inputDice',
    'grantCast',
    'hitRider',
    'grantAbility',
    'moveSelf',
    'teleportSelf',
    'createTerrain',
    'anchoredZone',
    'burst',
    'moveSummon',
    'summonInline',
    'transform',
    'naturalWeapon',
    'weaponOverride',
    'grantSpell',
    'phantom',
    'interruptCast',
    'suppressConditions',
    'sheetEffect',
    'askDm',
    'revealFog',
    'remoteSensor',
    'showTokens',
    'setWeather',
    'disperseZones',
    'worldTravel',
]);

const isPlainOption = (
    o: ChooseOneOption
): o is Exclude<ChooseOneOption, { kind: ChooseOneSpellOnlyKind }> =>
    !SPELL_ONLY_KINDS.has(o.kind);

export const flatEffects = (effects: Array<Effect | SpellEffect>): Effect[] =>
    effects.flatMap((e) =>
        e.kind === 'randomOf' || e.kind === 'when'
            ? (nestedEffects(e) ?? [])
            : e.kind === 'chooseOne'
              ? e.options.filter(isPlainOption)
              : SPELL_ONLY_KINDS.has(e.kind)
                ? []
                : [e as Effect]
    );

export const grantCastsOf = (
    effects: SpellEffect[],
    optionIndex = 0
): Array<{ effect: GrantCastEffect; index: number }> =>
    effects.flatMap((effect, index) => {
        if (effect.kind === 'grantCast') return [{ effect, index }];

        if (effect.kind !== 'chooseOne') return [];

        const option = effect.options[optionIndex] ?? effect.options[0];

        return option.kind === 'grantCast' ? [{ effect: option, index }] : [];
    });

export const hitRidersOf = (
    effects: SpellEffect[]
): Array<{ effect: HitRiderEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'hitRider' ? [{ effect, index }] : []
    );

export const grantAbilitiesOf = (
    effects: SpellEffect[],
    optionIndex = 0
): Array<{ effect: GrantAbilityEffect; slot: string }> =>
    effects.flatMap((effect, index) => {
        if (effect.kind === 'grantAbility')
            return [{ effect, slot: `${index}` }];

        if (effect.kind !== 'chooseOne') return [];

        const at = effect.options[optionIndex] ? optionIndex : 0;

        const option = effect.options[at];

        return option.kind === 'grantAbility'
            ? [{ effect: option, slot: `${index}.${at}` }]
            : [];
    });

export const anchoredZonesOf = (
    effects: SpellEffect[]
): Array<{ effect: AnchoredZoneEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'anchoredZone' ? [{ effect, index }] : []
    );

export const burstsOf = (
    effects: SpellEffect[]
): Array<{ effect: BurstEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'burst' ? [{ effect, index }] : []
    );

export const moveSummonOf = (effects: SpellEffect[]) =>
    effects.find((e) => e.kind === 'moveSummon');

export const grantSpellsOf = (
    effects: SpellEffect[]
): Array<{ effect: GrantSpellEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'grantSpell' ? [{ effect, index }] : []
    );

export const moveSelfOf = (effects: SpellEffect[]) => {
    const found = effects.find((e) => e.kind === 'moveSelf');

    return found?.kind === 'moveSelf' ? found : undefined;
};

export const teleportSelfOf = (effects: SpellEffect[]) =>
    effects.find((e) => e.kind === 'teleportSelf');

export const TELEPORT_FEET_BOUNDS = [5, 1000] as const;

/** `{ cast }` feet depend on the cast SL, so before the roll only a plain number is a known range */
export const fixedTeleportFeet = (
    teleport: ReturnType<typeof teleportSelfOf>
): number | undefined =>
    typeof teleport?.feet === 'number' ? teleport.feet : undefined;

export const cellPushOf = (effects: SpellEffect[]) => {
    const found = effects.find((e) => e.kind === 'push' && e.mode === 'toCell');

    return found?.kind === 'push' ? found : undefined;
};

export const inputDiceOf = (
    effects: SpellEffect[]
): { label: string; max: number } | undefined => {
    const found = effects.find((e) => e.kind === 'inputDice');

    return found?.kind === 'inputDice'
        ? { label: found.label, max: found.max }
        : undefined;
};

export const needsOption = (effects: SpellEffect[]) =>
    effects.some((e) => e.kind === 'chooseOne');

export const optionInRange = (
    effects: SpellEffect[],
    index: number | undefined
) =>
    effects.every(
        (e) =>
            e.kind !== 'chooseOne' ||
            (index !== undefined &&
                Number.isInteger(index) &&
                index >= 0 &&
                index < e.options.length)
    );

export const chosenSpellOnly = (
    effects: SpellEffect[],
    optionIndex: number | undefined
): SpellEffect[] =>
    effects.flatMap((e) => {
        if (e.kind !== 'chooseOne')
            return SPELL_ONLY_KINDS.has(e.kind) ? [e] : [];

        const option = e.options[optionIndex ?? 0] ?? e.options[0];

        return SPELL_ONLY_KINDS.has(option.kind) ? [option] : [];
    });

export const expandChosen = (effects: SpellEffect[], index = 0): Effect[] =>
    effects.flatMap((e) =>
        e.kind === 'chooseOne'
            ? [e.options[index] ?? e.options[0]].filter(isPlainOption)
            : SPELL_ONLY_KINDS.has(e.kind)
              ? []
              : [e as Effect]
    );
