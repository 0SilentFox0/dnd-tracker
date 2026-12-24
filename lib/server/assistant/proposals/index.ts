import 'server-only';
/**
 * Proposals stored in `ai_proposals` before the assistant moved to intents. They are listed,
 * applied and rejected here; nothing creates new ones, and no other module reads the table.
 */
export { applyProposal } from './apply';
export { listIntentLinks } from './link';
export { listProposals, listProposalSummaries, rejectProposal } from './store';
