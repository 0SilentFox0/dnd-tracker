export type PackKind = 'mechanic' | 'scale' | 'condition';

export type EntryProblem =
    | { code: 'invalid'; issues: { path: string; message: string }[] }
    | { code: 'newer' | 'tooBig' | 'limit' | 'foreignId' }
    | {
          code:
              | 'effectOutside'
              | 'conditionOutside'
              | 'refMissing'
              | 'refTwice';
          names: string[];
      };

export type EntryWarning =
    | {
          code: 'unknownFields' | 'unknownVariables' | 'conditionOutside';
          names: string[];
      }
    | { code: 'iconDropped' | 'renamed' };

export interface RuleText {
    title: string;
    lines: string[];
    note?: string;
}

export interface BookSectionView {
    id: string;
    title: string;
    entries: RuleText[];
    collapsed?: boolean;
}
