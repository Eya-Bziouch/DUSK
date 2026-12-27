import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('never puts a dialog or a form inside a form, where its submit button does nothing', () => {
  const files = globSync('src/**/*.tsx');
  expect(files.length).toBeGreaterThan(30);
  const nested = files.filter((file) =>
    [...readFileSync(file, 'utf8').matchAll(/<form\b([\s\S]*?)<\/form>/g)].some(([, inside]) => /<(form|\w*Dialog|SubjectForm)\b/.test(inside!)));
  expect(nested).toEqual([]);
});
