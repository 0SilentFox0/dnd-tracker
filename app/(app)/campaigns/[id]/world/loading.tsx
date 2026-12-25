import { RoutePending } from '@/components/common/skeleton';

/** Full-screen scene: no generic skeleton, the page backdrop shows until the scene mounts */
export default function Loading() {
    return <RoutePending />;
}
