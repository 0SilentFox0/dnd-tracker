'use client';

import type { RollProps } from './sheet/StatsCards';
import {
    AbilitiesSection,
    LangsProfsSection,
    PassivesSection,
    SkillsSection,
} from './sheet/StatsSections';

import type { StatsTabProps } from '@/components/systems/types';

export function StatsTab({ section, onRoll, canRoll }: StatsTabProps) {
    const roll: RollProps = { canRoll, onRoll };

    if (section === 'top') return <AbilitiesSection roll={roll} />;

    return (
        <div className="flex flex-col gap-6">
            <SkillsSection roll={roll} />
            <PassivesSection />
            <LangsProfsSection />
        </div>
    );
}
