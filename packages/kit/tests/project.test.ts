// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(import.meta.dirname, '../src');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name));
const importsOf = (file: string) =>
  [...readFileSync(join(src, file), 'utf8').matchAll(/(?:\bfrom|\bimport) '([^'.][^']*)'/g)].map((match) => match[1]!);

describe('依存の維持', () => {
  it('dependencies は 3 つのサブモジュールだけ', () => {
    const pkg = JSON.parse(readFileSync(join(src, '../package.json'), 'utf8'));
    expect(Object.keys(pkg.dependencies)).toEqual(['glyphlet', 'plucklet', 'trellislet']);
  });

  it('外部の import は React だけで、React 版以外では使わない', () => {
    for (const file of files) {
      const external = importsOf(file).filter((name) => !/^(glyphlet|plucklet|trellislet)(\/|$)/.test(name));
      expect(external.filter((name) => !(file.startsWith('react/') && name === 'react')), file).toEqual([]);
    }
  });

  it('Plucklet と Glyphlet の import は、差し替え用の 3 ファイルと、動きに音を付ける 2 ファイルに限る', () => {
    const boundary = files.filter((file) => importsOf(file).some((name) => /^(glyphlet|plucklet)/.test(name)));
    expect(boundary.sort()).toEqual(['core/engine.ts', 'core/motion-sound.ts', 'elements/draw-icon.ts', 'react/Motion.tsx', 'react/icon-set.ts']);
  });
});
