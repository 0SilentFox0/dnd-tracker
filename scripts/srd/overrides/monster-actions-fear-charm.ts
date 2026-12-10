import { repeatSaveOnDamage } from './grants';
import {
    cond,
    fearImmunity,
    type Override,
    strike,
} from './monster-action-helpers';

import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const fetidCloudLimits: SpellEffect = {
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 1 },
    linkedToCondition: 'poisoned',
    markers: ['action_or_bonus', 'no_reaction'],
    ability: {
        id: 'fetid-cloud-limits',
        name: 'Fetid Cloud',
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'note',
                text: 'Action or Bonus Action, not both; no Reactions.',
            },
        ],
    },
};

const luringSongLock: SpellEffect = {
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 99 },
    linkedToCondition: 'charmed',
    markers: ['skip_action', 'no_bonus_action', 'no_reaction'],
    ability: {
        id: 'luring-song-approach',
        name: 'Luring Song: approach',
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'forcedAction', action: 'approach', target: 'self' }],
    },
};

export const FEAR_CHARM_OVERRIDES: Record<string, Override> = {
    'srd-2024_nalfeshnee_horror-nimbus-recharge-5-6': {
        resolution: fearImmunity,
        spellEffects: [
            strike('psychic'),
            {
                ...cond('frightened', 10),
                breakOnDamage: true,
                endsOn: ['outOfSight'],
            },
        ],
    },
    'srd-2024_cloaker_moan': {
        resolution: fearImmunity,
        spellEffects: [cond('frightened', 1)],
    },
    'srd-2024_lamia_corrupting-touch': {
        spellEffects: [
            strike('psychic'),
            cond('charmed', 600),
            cond('poisoned', 600),
        ],
    },
    'srd-2024_dretch_fetid-cloud-1-day': {
        spellEffects: [cond('poisoned', 1), fetidCloudLimits],
    },
    'srd-2024_harpy_luring-song': {
        filter: { creatureTypes: ['humanoid', 'giant'] },
        resolution: fearImmunity,
        spellEffects: [
            cond('charmed', 99, { saveEnds: 'wisdom' }),
            luringSongLock,
            repeatSaveOnDamage(99, {
                type: 'not',
                condition: { type: 'actorIsGrantSource' },
            }),
        ],
    },
};
