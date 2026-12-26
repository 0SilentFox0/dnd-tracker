export type { CampaignSpellContext } from '../types/participant';
export {
    actionsPerTurnPool,
    applyBonusActionUsed,
    applyMainActionUsed,
    getEffectiveArmorClass,
    grantExtraActions,
    setExtraActionPool,
} from './helpers';
export { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
