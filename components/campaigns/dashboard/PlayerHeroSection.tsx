import { PlayerHeroCard } from './PlayerHeroCard';

import { SystemGate } from '@/components/systems/SystemGate';
import { RoleScope } from '@/lib/i18n/scopes/role-scope';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

type CardProps = React.ComponentProps<typeof PlayerHeroCard>;

export function PlayerHeroSection({
    campaignId,
    data,
    system,
}: CardProps & { system: SystemSelection }) {
    return (
        <RoleScope route="[id]" role="player" campaignId={campaignId}>
            <SystemGate system={system}>
                <PlayerHeroCard campaignId={campaignId} data={data} />
            </SystemGate>
        </RoleScope>
    );
}
