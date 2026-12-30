/** Lists what the owner has approved: npm run content:status */
import { approvedContent, itemStates, type ApprovalState } from '../src/core/content/approval';
import { loadContent, sha256 } from './content/load';

const TITLES: Record<ApprovalState, string> = {
  approved: 'Approved',
  changed: 'Changed since the approval (a draft again)',
  never: 'Never approved',
};

const { content, approvals } = loadContent();
const items = itemStates(content, approvals, sha256);
for (const state of ['approved', 'changed', 'never'] as const) {
  const keys = items.filter((item) => item.state === state).map((item) => item.key);
  console.log(`${TITLES[state]}: ${keys.length}`);
  for (const key of keys) console.log(`  ${key}${state === 'never' ? '' : `  (${approvals[key]!.on})`}`);
}
const { texts } = approvedContent(content, approvals, sha256);
const included = Object.entries(texts).flatMap(([language, { roadmaps }]) => Object.keys(roadmaps).map((id) => `${id} (${language})`));
console.log(`\nRoadmaps in a normal build: ${included.join(', ') || 'none'}`);
