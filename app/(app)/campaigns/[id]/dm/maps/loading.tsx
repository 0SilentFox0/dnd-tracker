import { ContentListSkeleton, EntityCardSkeleton } from '@/components/common/skeleton/ContentListSkeleton';

export default function Loading() {
    return (
        <ContentListSkeleton
            card={<EntityCardSkeleton icon={false} blocks={2} pills={0} />}
        />
    );
}
