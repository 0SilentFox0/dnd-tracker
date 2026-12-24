import { useState } from 'react';

import { pickedAdvanceKey } from '@/systems/wfrp/rules/skills/pick';

export function useSkillPick({ anySpec }: { anySpec?: boolean } = {}) {
    const [skill, setSkill] = useState('');

    const [spec, setSpec] = useState('');

    const pickSkill = (key: string) => {
        setSkill(key);
        setSpec('');
    };

    return {
        skill,
        spec,
        advanceKey: pickedAdvanceKey(skill, spec, { anySpec }),
        pickSkill,
        setSpec,
        reset: () => pickSkill(''),
    };
}

export type SkillPick = ReturnType<typeof useSkillPick>;
