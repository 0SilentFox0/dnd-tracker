import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `UnitFormPage`: back link, six-tab rail, preview aside */
export function UnitFormSkeleton() {
    return <FormPageSkeleton tabs={6} chrome={{ back: true, side: true }} />;
}
