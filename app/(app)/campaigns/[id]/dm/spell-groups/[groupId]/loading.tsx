import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

export default function Loading() {
    return <FormPageSkeleton chrome={{ back: true, side: true }} />;
}
