import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Neutral form frame, not a copy of the quiz shell: the same routes also load `SystemDraftForm` or redirect */
export function CharacterFormSkeleton() {
    return <FormPageSkeleton shape={{ layout: 'tabs' }} chrome={{ lead: true }} tabs={4} actions={2} />;
}
