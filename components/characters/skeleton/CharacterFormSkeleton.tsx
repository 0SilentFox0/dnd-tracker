import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `NewCharacterForm` / `PlayerDraftForm`: hero avatar lead, tab bar, cancel + submit */
export function CharacterFormSkeleton() {
    return <FormPageSkeleton tabs={{ count: 4, layout: 'tabs' }} chrome={{ lead: true }} actions={{ count: 2 }} />;
}
