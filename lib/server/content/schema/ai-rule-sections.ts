/** Rule sections the assistant cannot write: `rules.update` refuses them and the rules schema it reads omits them */
export const AI_HIDDEN_RULE_SECTIONS: readonly string[] = [
    'customMechanics',
    'scales',
    'magicLayers',
    'actionBudgets',
];
