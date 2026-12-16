import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `SpellCreateForm` / `SpellEditForm`: back link, eight-tab rail, preview aside */
export function SpellFormSkeleton() {
    return <FormPageSkeleton tabs={{ count: 8 }} chrome={{ back: true, side: true }} />;
}
