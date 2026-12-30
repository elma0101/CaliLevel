/**
 * The Vite plugin of src/content/. It checks the files and stops the build at a problem.
 * - A normal build (`drafts: false`): every file is replaced by its approved part, so a draft is
 *   not in the bundle at all.
 * - A test build or `npm run dev` (`drafts: true`): the files stay as they are, and
 *   `virtual:content-review` tells which items are drafts.
 */
import path from 'node:path';
import type { Plugin } from 'vite';
import { approvedContent, itemStates } from '../../src/core/content/approval.ts';
import type { Content } from '../../src/core/content/types.ts';
import { CONTENT_DIR, loadContent, sha256 } from './load.ts';

const REVIEW = 'virtual:content-review';

/** The files of src/content/ that the app imports, with this content in them. */
function filesOf(all: Content, included: Content): Record<string, unknown> {
  const files: Record<string, unknown> = { 'exercises.json': included.exercises };
  for (const { id } of all.roadmaps) files[`roadmaps/${id}.json`] = included.roadmaps.find((roadmap) => roadmap.id === id) ?? null;
  for (const language of Object.keys(all.texts)) {
    files[`texts/${language}/exercises.json`] = included.texts[language]?.exercises ?? {};
    files[`texts/${language}/roadmaps.json`] = included.texts[language]?.roadmaps ?? {};
  }
  return files;
}

export function contentPlugin({ drafts, dir = CONTENT_DIR }: { drafts: boolean; dir?: string }): Plugin {
  return {
    name: 'content',
    enforce: 'pre',
    buildStart() {
      loadContent(dir);
    },
    resolveId(id) {
      return id === REVIEW ? `\0${REVIEW}` : null;
    },
    load(id) {
      const file = path.relative(dir, id.split('?')[0]!).split(path.sep).join('/');
      if (id === `\0${REVIEW}`) {
        const { content, approvals } = loadContent(dir);
        // Not in a normal build, even if something there imported it.
        const items = drafts ? itemStates(content, approvals, sha256) : [];
        for (const name of ['approvals.json', ...Object.keys(filesOf(content, content))]) this.addWatchFile(path.join(dir, name));
        return `export default ${JSON.stringify(items)}`;
      }
      if (drafts || !file.endsWith('.json') || file.startsWith('..') || path.isAbsolute(file)) return null;
      const { content, approvals } = loadContent(dir);
      const files = filesOf(content, approvedContent(content, approvals, sha256));
      // approvals.json and ids.json are for the scripts: the app has no use for them.
      if (!(file in files)) throw new Error(`A normal build must not import src/content/${file}`);
      return JSON.stringify(files[file]);
    },
  };
}
