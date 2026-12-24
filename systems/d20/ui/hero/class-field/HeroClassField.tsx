'use client';

import { CharacterClassesField } from './CharacterClassesField';

import type { HeroClassFieldProps } from '@/components/systems/types';
import { useClassEntriesField } from '@/systems/d20/hooks/hero';

export function HeroClassField({ basicInfo, classMode }: HeroClassFieldProps) {
    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

    return (
        <CharacterClassesField
            value={basicInfo.data.classes ?? []}
            classes={classMode.classes}
            onChange={setClasses}
        />
    );
}
