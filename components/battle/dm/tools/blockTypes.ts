import type { DmToolId, DmToolsMode } from '@/lib/utils/battle/dm-tools';

export interface DmBlockToolsProps {
    mode: DmToolsMode;
    inUse: ReadonlySet<DmToolId>;
}
