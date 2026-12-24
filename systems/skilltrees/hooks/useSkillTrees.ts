import { useQuery } from '@tanstack/react-query';

import { getSkillTrees } from '../api/skill-trees';
import { skillKeys } from './keys';


export function useSkillTrees(campaignId: string) {
    return useQuery({
        queryKey: skillKeys.trees(campaignId),
        queryFn: () => getSkillTrees(campaignId),
        enabled: !!campaignId,
    });
}
