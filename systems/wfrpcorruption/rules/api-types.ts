import type {
    ExposureDegree,
    ExposureSkill,
} from '@/systems/wfrpcorruption/rules/constants';
import type {
    CorruptionState,
    GrantSummary,
} from '@/systems/wfrpcorruption/rules/types';

export type CorruptionGrantBody =
    | { points: number; reason: string }
    | {
          exposure: { degree: ExposureDegree; skill: ExposureSkill };
          reason: string;
      };

export type CorruptionUndoBody = { grantId: string };

export type CorruptionGrantResult = {
    grantId?: string;
    corruption: CorruptionState;
    summary: GrantSummary;
};

export type CorruptionUndoResult = { corruption: CorruptionState };
