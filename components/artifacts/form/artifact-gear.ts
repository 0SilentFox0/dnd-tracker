import type { systemUiOf } from '@/components/systems';
import { ArtifactSlot } from '@/lib/constants/content/artifacts';
import type { useArtifactForm } from '@/lib/hooks/artifacts/form';
import { isWeaponSlot } from '@/lib/utils/artifacts/weapon-slot';

/** Which gear editors the form shows, and whether it keeps numbers that no editor of the system reads */
export function artifactGear(
    data: ReturnType<typeof useArtifactForm>['form']['data'],
    {
        parts,
        hasClasses,
    }: {
        parts: ReturnType<typeof systemUiOf>['formParts'];
        hasClasses: boolean;
    }
) {
    return {
        hasWeapon: !!parts?.artifactWeapon && isWeaponSlot(data.slot),
        hasArmor:
            !!parts?.artifactArmor &&
            hasClasses &&
            data.slot === ArtifactSlot.ARMOR &&
            !data.item?.property,
        unreadGear:
            !data.systemStats &&
            ((!parts?.artifactWeapon && Object.keys(data.weapon).length > 0) ||
                (!parts?.artifactArmor && !!data.armor)),
    };
}
