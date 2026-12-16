import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `NewCharacterForm` / `PlayerDraftForm`: hero avatar lead, tab bar, cancel + submit */
export function CharacterFormSkeleton() {
    return <FormPageSkeleton shape={{ layout: 'tabs' }} chrome={{ lead: true }} tabs={4} actions={2} />;
}
