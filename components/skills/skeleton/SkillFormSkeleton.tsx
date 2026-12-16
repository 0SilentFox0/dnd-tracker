import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `SkillCreateForm`: back link, three-tab rail, preview aside */
export function SkillFormSkeleton() {
    return <FormPageSkeleton tabs={3} chrome={{ back: true, side: true }} actions={2} />;
}
