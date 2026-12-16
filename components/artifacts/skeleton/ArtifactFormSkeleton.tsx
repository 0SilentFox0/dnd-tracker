import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `ArtifactForm`: back link, tab rail, preview aside, cancel + submit */
export function ArtifactFormSkeleton() {
    return <FormPageSkeleton tabs={{ count: 4 }} chrome={{ back: true, side: true }} actions={{ count: 2 }} />;
}
