import assert from 'node:assert/strict';
import test from 'node:test';
import { toTestText, toTestTexts } from './testLanguage';

test('a text gets the marks and is about 30 % longer', () => {
  const text = 'There is no workout planned yet.';
  const result = toTestText(text);
  assert.ok(result.startsWith(`⟦${text} `) && result.endsWith('⟧'));
  const growth = (result.length - 2) / text.length;
  assert.ok(growth >= 1.25 && growth <= 1.4, String(growth));
});

test('variables are kept', () => {
  assert.match(toTestText('Version {{version}}'), /^⟦Version \{\{version\}\} .+⟧$/);
});

test('every text of a tree is changed and the keys stay', () => {
  const result = toTestTexts({ a: 'One', b: { c_one: '{{count}} set', c_other: '{{count}} sets' } }) as {
    a: string;
    b: Record<string, string>;
  };
  assert.match(result.a, /^⟦One .+⟧$/);
  assert.deepEqual(Object.keys(result.b), ['c_one', 'c_other']);
});

test('lists of texts are changed too, and no text stays no text', () => {
  const result = toTestTexts({ cues: ['One.', 'Two.'], safety: [] as string[], steps: { base: { note: null } } });
  assert.equal(result.cues.length, 2);
  for (const cue of result.cues) assert.match(cue, /^⟦(One|Two)\. .*⟧$/);
  assert.deepEqual([result.safety, result.steps], [[], { base: { note: null } }]);
});
