import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `ArtifactForm`: back link, tab rail, preview aside, cancel + submit */
export function ArtifactFormSkeleton() {
    return <FormPageSkeleton tabs={4} back side actions={2} />;
}
