import { rounds, SPELL_DURATION } from './durations';

import type { Condition } from '@/lib/utils/abilities/schema/conditions';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

export const repeatSaveOnDamage = (
    n = SPELL_DURATION,
    condition?: Condition
): SpellEffect => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: rounds(n),
    ability: {
        id: 'repeat-save-on-damage',
        name: 'Repeat save on damage',
        trigger: { event: 'damageTaken', role: 'target' },
        ...(condition && { condition }),
        effects: [{ kind: 'repeatSave', target: 'self', match: 'grant' }],
    },
});

const endsOn = (
    id: string,
    name: string,
    trigger: Extract<
        SpellEffect,
        { kind: 'grantAbility' }
    >['ability']['trigger'],
    n: number
): SpellEffect => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: rounds(n),
    ability: {
        id,
        name,
        trigger,
        effects: [{ kind: 'endEffect', target: 'self', match: 'grant' }],
    },
});

export const endsOnHealed = (n: number): SpellEffect =>
    endsOn(
        'ends-on-healed',
        'Closes when healed',
        { event: 'healed', role: 'target', fromSpell: true },
        n
    );

export const endsOnOwnAction = (
    n: number,
    whenDealing = false
): SpellEffect[] => [
    endsOn(
        'ends-on-attack',
        'Ends on attack',
        { event: 'attack', phase: 'after', role: 'attacker' },
        n
    ),
    endsOn(
        'ends-on-cast',
        'Ends on cast',
        { event: 'spellCast', phase: 'after', role: 'caster' },
        n
    ),
    ...(whenDealing
        ? [
              endsOn(
                  'ends-on-damage',
                  'Ends on dealing damage',
                  { event: 'damageTaken', role: 'source' },
                  n
              ),
          ]
        : []),
];
