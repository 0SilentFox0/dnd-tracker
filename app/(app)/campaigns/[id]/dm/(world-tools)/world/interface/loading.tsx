import { LoadingState } from '@/components/common/states/LoadingState';
import { HudPage } from '@/components/hud/page';

export default function Loading() {
    return (
        <HudPage width="wide">
            <LoadingState variant="cards" count={2} />
        </HudPage>
    );
}
