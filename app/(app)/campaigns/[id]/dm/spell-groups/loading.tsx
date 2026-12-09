import { ContentListSkeleton, EntityCardSkeleton } from '@/components/common/skeleton/ContentListSkeleton';

export default function Loading() {
    return (
        <ContentListSkeleton
            actions={2}
            card={<EntityCardSkeleton icon={false} pills={0} />}
        />
    );
}
