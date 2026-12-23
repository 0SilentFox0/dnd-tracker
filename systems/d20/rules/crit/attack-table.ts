import type { CriticalEffect } from '@/types/battle-crits';

export const CRITICAL_SUCCESS_EFFECTS: CriticalEffect[] = [
    {
        id: 1,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'double_damage',
            value: 2,
        },
    },
    {
        id: 2,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'max_damage',
        },
    },
    {
        id: 3,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'advantage_next_attack',
            duration: 2,
            target: 'self',
        },
    },
    {
        id: 4,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'ac_debuff',
            value: -2,
            duration: 1,
            target: 'target',
        },
    },
    {
        id: 5,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'additional_damage',
            value: '1d6',
        },
    },
    {
        id: 6,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'free_attack',
            duration: 1,
            target: 'self',
        },
    },
    {
        id: 7,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'block_bonus_action',
            duration: 1,
            target: 'target',
        },
    },
    {
        id: 8,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'ignore_reactions',
            target: 'target',
        },
    },
    {
        id: 9,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'advantage_on_target',
            duration: 2,
            target: 'target',
        },
    },
    {
        id: 10,
        type: 'success',
        flavorCount: 3,
        effect: {
            type: 'combo_attack',
            value: 'disadvantage',
            duration: 1,
            target: 'self',
        },
    },
];

export const CRITICAL_FAIL_EFFECTS: CriticalEffect[] = [
    {
        id: 1,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'simple_miss',
        },
    },
    {
        id: 2,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'prone',
            duration: 2,
            target: 'self',
        },
    },
    {
        id: 3,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'disadvantage_next_attack',
            duration: 2,
            target: 'self',
        },
    },
    {
        id: 4,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'lose_bonus_action',
            duration: 1,
            target: 'self',
        },
    },
    {
        id: 5,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'weakened_next_hit',
            value: 0.5,
            duration: 2,
            target: 'self',
        },
    },
    {
        id: 6,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'ac_debuff',
            value: -2,
            duration: 1,
            target: 'self',
        },
    },
    {
        id: 7,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'provoke_opportunity_attack',
            target: 'self',
        },
    },
    {
        id: 8,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'lose_reaction',
            duration: 1,
            target: 'self',
        },
    },
    {
        id: 9,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'advantage_on_self',
            duration: 2,
            target: 'self',
        },
    },
    {
        id: 10,
        type: 'fail',
        flavorCount: 3,
        effect: {
            type: 'lose_action',
            duration: 1,
            target: 'self',
        },
    },
];
