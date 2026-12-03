import type { BranchLevel } from '@/lib/utils/skills/progression';

export { D20_REACH } from '@/systems/d20/rules/attack/ability';
export { nickFree } from '@/systems/d20/rules/attack/mastery';
export { beginConcentration } from '@/systems/d20/rules/concentration/sustain';
export { D20_CONDITION_SET } from '@/systems/d20/rules/conditions';
export { applyCondition5e } from '@/systems/d20/rules/conditions/apply';
export { isFiveE } from '@/systems/d20/rules/damage-model';
export { isStatblockUnit } from '@/systems/d20/rules/participant/unit-statblock';
export {
    canReact,
    pickMeleeAttack,
} from '@/systems/d20/rules/reactions/reaction';
export { D20_SCENE } from '@/systems/d20/rules/scene-state';
export type { D20ParticipantState } from '@/systems/d20/rules/state';
export {
    D20_STATE,
    d20State,
    d20StateData,
    readTrueFlag,
    registerD20Ext,
    withD20State,
} from '@/systems/d20/rules/state';

declare module '@/lib/server/systems/types' {
    interface HeroProgress {
        levels?: Record<string, BranchLevel>;
        magicMainSkillIds?: Set<string>;
    }
}
