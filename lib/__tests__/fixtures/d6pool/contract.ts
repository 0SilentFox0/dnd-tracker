import type { SystemUi } from '@/components/systems/types';
import type { SystemServer } from '@/lib/server/systems/types';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type {
    DamageResult,
    RuleSystemCombat,
    RuleSystemDefinition,
} from '@/lib/utils/rules/systems/types';

type RequiredKeys<T> = {
    [K in keyof T]-?: object extends Pick<T, K> ? never : K;
}[keyof T];

/** tsc keeps each map exact: a slot that becomes optional or a new required one is an error here */
type Slots<T> = Record<RequiredKeys<T>, 'own' | 'stub'>;

/** What the contract demands of a base; `stub` marks a 5e concept the fixture has to switch off or fake */
export const D6POOL_CONTRACT = {
    system: {
        key: 'own',
        progression: 'own',
        characteristics: 'own',
        sheetTest: 'own',
        rest: 'own',
        combat: 'own',
        conditionSet: 'own',
        magic: 'stub',
        identity: 'stub',
        lineage: 'stub',
        attacks: 'own',
        spells: 'stub',
        items: 'own',
        inventory: 'own',
    } satisfies Slots<RuleSystemDefinition>,
    progression: {
        levels: 'stub',
        xpFor: 'stub',
        maxHp: 'own',
        hpLabel: 'own',
    } satisfies Slots<RuleSystemDefinition['progression']>,
    rest: { kinds: 'stub' } satisfies Slots<RuleSystemDefinition['rest']>,
    combat: {
        judge: 'own',
        dice: 'own',
        tieBreak: 'own',
        resolveAttack: 'own',
        abortedRoll: 'own',
        damage: 'own',
        onZeroHp: 'own',
        initiative: 'own',
    } satisfies Slots<RuleSystemCombat>,
    damage: { doubleDice: 'stub' } satisfies Slots<DamageResult>,
    attackRoll: {
        isHit: 'own',
        isCritical: 'own',
        isCriticalFail: 'stub',
        totalAttackValue: 'own',
        attackBonus: 'own',
        advantageUsed: 'stub',
        chosenD20: 'stub',
    } satisfies Slots<AttackRollResult>,
    /** Not in the types: `assertSystemContract` wants every 5e column of the hero row filled */
    contractTest: { statsFill: 'stub' },
    server: { schemas: 'own', balance: 'stub' } satisfies Slots<SystemServer>,
    ui: {
        battle: 'own',
        HeroStats: 'own',
        StatsTab: 'own',
        RollDialogBody: 'own',
        StatsFields: 'own',
        UnitStatsFields: 'own',
        hideProgression: 'stub',
    } satisfies Slots<SystemUi>,
};
