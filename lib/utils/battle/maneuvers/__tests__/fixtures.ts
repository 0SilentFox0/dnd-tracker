import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import {
    byId,
    CLAWS,
    hpOf,
    placed,
    testMap,
} from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { packAbility } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export const MAP: BattleMapConfig = testMap(20);

export const ABILITIES = {
    dive: resolved(packAbility('units', 'humans-royal-griffin', 'unit-dive'), {
        type: 'unit',
        id: 'g',
    }),
    squall: resolved(
        packAbility('units', 'humans-battle-griffin', 'unit-squall'),
        { type: 'unit', id: 'g' }
    ),
    fireBurst: resolved(
        packAbility('units', 'demons-fire-demon', 'unit-fire-burst'),
        { type: 'unit', id: 'g' }
    ),
};

export const unit = placed;

export const griffin = (ability: keyof typeof ABILITIES, at?: GridPoint) =>
    unit('g', {
        side: ParticipantSide.ALLY,
        at,
        abilities: [ABILITIES[ability]],
    });

export const percentOfAttack = (owner: BattleParticipant, value: number) =>
    resolveAmount(
        { percentOf: 'ownerAttack', value },
        { owner, rng: () => 0, participants: [owner], rules: DEFAULT_RULES }
    );

export const hp = hpOf;

export { byId, CLAWS };

export function perform(
    ps: BattleParticipant[],
    ability: keyof typeof ABILITIES,
    opts: {
        targetIds?: string[];
        targetCell?: GridPoint;
        map?: BattleMapConfig;
        rng?: Rng;
        round?: number;
    } = {}
) {
    return runAbilities(
        ps,
        {
            type: 'action',
            actorId: 'g',
            abilityKey: ABILITIES[ability].key,
            targetIds: opts.targetIds ?? [],
            ...(opts.targetCell && { targetCell: opts.targetCell }),
        },
        {
            rules: DEFAULT_RULES,
            round: opts.round ?? 1,
            rng: opts.rng ?? (() => 0),
            ...(opts.map && { map: opts.map }),
        }
    );
}
