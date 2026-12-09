import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { SkillLevel } from '@/lib/utils/characters/skills';

const LEVEL_KEY = { 0: '0', 0.5: 'half', 1: '1', 2: '2' } as const;

interface SkillLevelControlProps {
    level: SkillLevel;
    onCycle?: () => void;
}

export function SkillLevelControl({ level, onCycle }: SkillLevelControlProps) {
    const t = useTranslations('characters.skills.level');

    const label = t(LEVEL_KEY[level]);

    if (!onCycle)
        return <span className="text-xs text-muted-foreground">{label}</span>;

    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCycle}
            className="h-6 px-1 text-xs"
        >
            {label}
        </Button>
    );
}
