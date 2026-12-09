import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `SkillCreateForm`: back link, three-tab rail, preview aside */
export function SkillFormSkeleton() {
    return <FormPageSkeleton tabs={3} back side actions={2} />;
}
