import {
    Blocks,
    BookOpen,
    Cog,
    Crosshair,
    Crown,
    Dices,
    FlaskConical,
    Gem,
    GraduationCap,
    HeartPulse,
    type LucideIcon,
    Mountain,
    Play,
    Scale,
    Shield,
    Sparkle,
    SquareFunction,
    Sword,
    Swords,
    Tent,
    Users,
    WandSparkles,
    Workflow,
    Zap,
} from 'lucide-react';

import type { RulesGroup } from '@/lib/utils/rules/builder/groups';

export const GROUP_ICONS: Record<RulesGroup, LucideIcon> = {
    combat: Swords,
    survival: HeartPulse,
    checks: Dices,
    magic: WandSparkles,
    heroes: Crown,
    world: Mountain,
    modules: Blocks,
    mechanics: Workflow,
    advanced: Cog,
};

/** Core sections only: module sections fall back to their group icon */
const SUBGROUP_ICONS: Partial<Record<string, LucideIcon>> = {
    system: Scale,
    lore: BookOpen,
    criticals: Sparkle,
    initiative: Zap,
    concentration: Crosshair,
    actions: Play,
    conditions: Cog,
    formulas: SquareFunction,
    saves: Shield,
    items: Gem,
    classes: GraduationCap,
    spellIngredients: FlaskConical,
    outOfCombat: Tent,
    encounters: Users,
    defaultAttacks: Sword,
};

export const subgroupIcon = (id: string, group: RulesGroup): LucideIcon =>
    SUBGROUP_ICONS[id] ?? GROUP_ICONS[group];
