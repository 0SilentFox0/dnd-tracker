import type { CharacterTypeValue } from '@/lib/constants/characters';
import { characterToFormData } from '@/lib/utils/characters/character-form';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { HeroFormRules } from '@/lib/utils/rules/systems/types';
import type { Character, CharacterFormData } from '@/types/characters';

export interface InitialFormOptions {
    initialData?: Partial<Character> | Partial<CharacterFormData>;
    type?: CharacterTypeValue;
    heroForm?: HeroFormRules;
    seedCharacteristics?: () => SystemData | undefined;
}

export function initialFormData({
    initialData,
    type,
    heroForm,
    seedCharacteristics,
}: InitialFormOptions): CharacterFormData {
    const base = initialData
        ? 'basicInfo' in initialData
            ? { ...defaultCharacterFormData, ...initialData }
            : characterToFormData(initialData as Partial<Character>, {
                  slots: heroForm?.slots,
              })
        : defaultCharacterFormData;

    const typed = type
        ? { ...base, basicInfo: { ...base.basicInfo, type } }
        : base;

    const seed = typed.characteristics ? undefined : seedCharacteristics?.();

    return seed ? { ...typed, characteristics: seed } : typed;
}
