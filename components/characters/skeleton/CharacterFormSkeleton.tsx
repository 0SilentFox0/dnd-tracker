import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors the quiz shell: header, stepper, content, footer, hero card */
export function CharacterFormSkeleton() {
    return <FormPageSkeleton shape={{ layout: 'tabs' }} chrome={{ lead: true }} tabs={4} actions={2} />;
}
