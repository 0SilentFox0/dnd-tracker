import { ContentListSkeleton, EntityCardSkeleton } from '@/components/common/skeleton/ContentListSkeleton';

export default function Loading() {
    return (
        <ContentListSkeleton search card={<EntityCardSkeleton blocks={2} />} />
    );
}
