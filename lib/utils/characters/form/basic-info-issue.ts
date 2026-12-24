import { CharacterType } from '@/lib/constants/characters';
import type { CharacterFormData } from '@/types/characters';

/** The first missing field of the basic info: a key of `characters.form.validation` */
export function basicInfoIssue(
    info: CharacterFormData['basicInfo'],
    required: { race: boolean; class: boolean }
): 'raceRequired' | 'classRequired' | 'controllerRequired' | null {
    if (required.race && !info.race) return 'raceRequired';

    if (required.class && !info.class.trim()) return 'classRequired';

    if (info.type === CharacterType.PLAYER && !info.controlledBy)
        return 'controllerRequired';

    return null;
}
