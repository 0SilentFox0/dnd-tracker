import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `ArtifactForm`: back link, tab rail, preview aside, cancel + submit */
export function ArtifactFormSkeleton() {
    return <FormPageSkeleton tabs={4} chrome={{ back: true, side: true }} actions={2} />;
}
