import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `NewCharacterForm` / `PlayerDraftForm`: hero avatar lead, tab bar, cancel + submit */
export function CharacterFormSkeleton() {
    return <FormPageSkeleton layout="tabs" lead tabs={4} actions={2} />;
}
