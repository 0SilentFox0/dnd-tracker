export type CriticalEffectType =
    | 'double_damage'
    | 'max_damage'
    | 'advantage_next_attack'
    | 'ac_debuff'
    | 'additional_damage'
    | 'free_attack'
    | 'block_bonus_action'
    | 'ignore_reactions'
    | 'advantage_on_target'
    | 'combo_attack'
    | 'simple_miss'
    | 'prone'
    | 'disadvantage_next_attack'
    | 'lose_bonus_action'
    | 'weakened_next_hit'
    | 'provoke_opportunity_attack'
    | 'lose_reaction'
    | 'advantage_on_self'
    | 'lose_action'
    | 'negate_damage'
    | 'ac_buff'
    | 'negate_effects'
    | 'extra_action';

export interface CriticalEffect {
    id: number;
    type: 'success' | 'fail';
    flavorCount: number;
    effect: {
        type: CriticalEffectType;
        value?: number | string;
        duration?: number;
        target?: 'self' | 'target' | 'next_turn';
    };
}

export type CritKind = 'success' | 'fail';

export type CritSource = 'attack' | 'save';

/** Effects a critical may bring under the campaign's rules; disabled ones are already left out */
export interface CritCatalog {
    effects(source: CritSource, kind: CritKind): readonly CriticalEffect[];
}
