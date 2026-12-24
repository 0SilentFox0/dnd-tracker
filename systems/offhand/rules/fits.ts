import { ArtifactModifierType, ArtifactSlot } from '@/lib/constants/artifacts';
import { parseWeaponTraits } from '@/lib/constants/weapon-traits';
import { isRecord } from '@/lib/utils/common/is-record';
import type { SecondHandItem } from '@/lib/utils/rules/systems/types';

const isLight = (modifiers: unknown) =>
    Array.isArray(modifiers) &&
    modifiers.some(
        (m) =>
            isRecord(m) &&
            m.type === ArtifactModifierType.TRAITS &&
            parseWeaponTraits(m.value).includes('light')
    );

/** A light weapon may be held in the hand of the shield */
export const fitsOffHand = ({ slot, modifiers }: SecondHandItem): boolean =>
    slot === ArtifactSlot.WEAPON && isLight(modifiers);
