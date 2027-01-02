/**
 * Web Components 版の、エディタの補完データと型。
 * 実際の部品のクラスを型の元にするので、名前がずれると型検査で見つかる。
 */
import { elementSpecs, type ElementSpec } from './spec.ts';
import { VERSION } from './version.ts';

/** 型を置く先。アプリの依存から見分ける。 */
export const FRAMEWORKS = ['react', 'vue', 'svelte'] as const;
export type Framework = (typeof FRAMEWORKS)[number];

interface Source {
  /** 拡張子のない、書き出し先の中でのパス。例: `web-components/tl-button` */
  path: string;
  elements: ElementSpec[];
}

/** `'a' | 'b'` のような、決まった値だけの型なら、その値。 */
const choices = (type: string) => (/^(?:'[^']*'|\d+)(?:\s*\|\s*(?:'[^']*'|\d+))*$/.test(type) ? type.split('|').map((item) => item.trim().replace(/^'|'$/g, '')).filter(Boolean) : []);
/** 属性に文字で書けないもの（関数など）。 */
const writable = ({ type }: { type: string }) => !type.includes('=>');
const plain = (text: string | undefined) => text?.replace(/^'|'$/g, '');
const slotDoc = (name: string) => ({ name, ...(name === '' && { description: '中に置いた内容' }) });

/** Custom Elements Manifest 1.0.0。 */
export function manifest(sources: readonly Source[]): object {
  return {
    schemaVersion: '1.0.0',
    modules: sources.map(({ path, elements }) => ({
      kind: 'javascript-module',
      path: `${path}.ts`,
      declarations: elements.map(({ tag, className, description, props, events, slots, cssVars }) => ({
        kind: 'class',
        customElement: true,
        name: className,
        tagName: tag,
        ...(description && { description }),
        attributes: props.filter(writable).map(({ name, attribute, type, default: value, description: text }) => ({ name: attribute, fieldName: name, type: { text: type }, ...(value && { default: value }), ...(text && { description: text }) })),
        members: props.map(({ name, attribute, type, default: value, description: text }) => ({ kind: 'field', name, type: { text: type }, ...(writable({ type }) && { attribute }), ...(value && { default: value }), ...(text && { description: text }) })),
        events: events.map(({ name, detail }) => ({ name, type: { text: detail ? `CustomEvent<${detail}>` : 'CustomEvent' } })),
        slots: slots.map(slotDoc),
        cssProperties: cssVars.map((name) => ({ name })),
      })),
      exports: elements.flatMap(({ tag, className }) => [
        { kind: 'js', name: className, declaration: { name: className, module: `${path}.ts` } },
        { kind: 'custom-element-definition', name: tag, declaration: { name: className, module: `${path}.ts` } },
      ]),
    })),
  };
}

/** VS Code の HTML の補完（`html.customData`）。 */
export function vscodeData(sources: readonly Source[]): object {
  return {
    version: 1.1,
    tags: sources.flatMap(({ elements }) =>
      elements.map(({ tag, description, props }) => ({
        name: tag,
        description: { kind: 'markdown', value: description },
        attributes: props.filter(writable).map(({ attribute, type, default: value, description: text }) => ({
          name: attribute,
          description: [text, value && `既定は ${plain(value)}`].filter(Boolean).join('。'),
          // 付けるだけで効く属性には、値を求めない
          ...(type === 'boolean' ? { valueSet: 'v' } : choices(type).length > 0 && { values: choices(type).map((name) => ({ name })) }),
        })),
      })),
    ),
  };
}

/** JetBrains の補完（`web-types`）。 */
export function webTypes(sources: readonly Source[]): object {
  return {
    $schema: 'https://raw.githubusercontent.com/JetBrains/web-types/master/schema/web-types.json',
    name: 'letforge',
    version: VERSION,
    'description-markup': 'markdown',
    contributions: {
      html: {
        elements: sources.flatMap(({ elements }) =>
          elements.map(({ tag, description, props, events, slots }) => ({
            name: tag,
            description,
            attributes: props.filter(writable).map(({ attribute, type, default: value, description: text }) => ({
              name: attribute,
              ...(text && { description: text }),
              ...(value && { default: plain(value) }),
              value: type === 'boolean' ? { kind: 'no-value', type } : { type: choices(type).length > 0 ? choices(type).map((item) => `'${item}'`) : type },
            })),
            slots: slots.map((name) => ({ ...slotDoc(name), name: name || 'default' })),
            js: {
              events: events.map(({ name }) => ({ name })),
              properties: props.map(({ name, type }) => ({ name, type })),
            },
          })),
        ),
      },
    },
  };
}

/** 要素ごとの、props とイベントの型。 */
function elementMap(sources: readonly Source[]): string {
  const names = sources.flatMap(({ path, elements }) => elements.map((element) => ({ ...element, path })));
  return `// letforge が書き出した型。部品を足すと作り直されるので、直接編集しない。
${sources.map(({ path, elements }) => `import type { ${elements.map(({ className }) => className).sort().join(', ')} } from '../${path}';\n`).join('')}
/** 省ける形にする。値を渡さないときに \`undefined\` を書けるようにもする。 */
type Props<T, Names extends keyof T> = { [Name in Names]?: T[Name] | undefined };

export interface ElementMap {
${names
  .map(({ tag, className, props, events }) => {
    // JSX では、複数の語の名前を \`icon-only\` とも \`iconOnly\` とも書ける
    const dashed = props.filter((prop) => prop.attribute !== prop.name && writable(prop));
    return `  '${tag}': {
    element: ${className};
    props: Props<${className}, ${props.map(({ name }) => `'${name}'`).join(' | ') || 'never'}>${dashed.length > 0 ? ` & { ${dashed.map(({ name, attribute }) => `'${attribute}'?: ${className}['${name}'] | undefined`).join('; ')} }` : ''};
    events: { ${events.map(({ name, detail }) => `'${name}': CustomEvent${detail ? `<${detail}>` : ''}`).join('; ')} };
  };`;
  })
  .join('\n')}
}
`;
}

const NOTE = '// letforge が書き出した型。直接編集しない。\n';
const ATTRIBUTES = `type Attributes<T extends keyof ElementMap, Html> = Omit<Html, keyof ElementMap[T]['props']> & ElementMap[T]['props']`;
const DASHED_EVENTS = `type Events<E> = { [Name in keyof E as \`on\${Name & string}\`]?: ((event: E[Name]) => void) | undefined };`;

const FRAMEWORK_TYPES: Readonly<Record<Framework, string>> = {
  react: `${NOTE}import type { ClassAttributes, HTMLAttributes } from 'react';
import type { ElementMap } from './elements';

/** イベントは \`ontl-change\` のように書く。 */
${DASHED_EVENTS}
${ATTRIBUTES} & Events<ElementMap[T]['events']>;
type Tags = { [T in keyof ElementMap]: ClassAttributes<ElementMap[T]['element']> & Attributes<T, HTMLAttributes<ElementMap[T]['element']>> };

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends Tags {}
  }
}
`,
  vue: `${NOTE}import type { HTMLAttributes, ReservedProps } from 'vue';
import type { ElementMap } from './elements';

type Camel<Text extends string> = Text extends \`\${infer Head}-\${infer Tail}\` ? \`\${Head}\${Camel<Capitalize<Tail>>}\` : Text;
/** テンプレートの \`@tl-change\` は、型の上では \`onTlChange\` になる。 */
type Events<E> = { [Name in keyof E as \`on\${Capitalize<Camel<Name & string>>}\`]?: ((event: E[Name]) => void) | undefined };
${ATTRIBUTES} & Events<ElementMap[T]['events']>;
type Tags = { [T in keyof ElementMap]: new () => { $props: ReservedProps & Attributes<T, HTMLAttributes> } };

declare module 'vue' {
  interface GlobalComponents extends Tags {}
}
`,
  svelte: `${NOTE}import type { HTMLAttributes } from 'svelte/elements';
import type { ElementMap } from './elements';

/** イベントは \`ontl-change\` のように書く。 */
${DASHED_EVENTS}
${ATTRIBUTES} & Events<ElementMap[T]['events']>;
type Tags = { [T in keyof ElementMap]: Attributes<T, HTMLAttributes<ElementMap[T]['element']>> };

declare module 'svelte/elements' {
  interface SvelteHTMLElements extends Tags {}
}
`,
};

/** 補完データと型の一式。`read` は、書き出す部品の内容を返す。 */
export function editorFiles(paths: readonly string[], read: (path: string) => string, frameworks: readonly Framework[]): Map<string, string> {
  const sources = paths.map((path) => ({ path, elements: elementSpecs(read(path)) }));
  const json = (value: object) => `${JSON.stringify(value, null, 2)}\n`;
  return new Map([
    ['editor/custom-elements.json', json(manifest(sources))],
    ['editor/vscode.json', json(vscodeData(sources))],
    ['editor/web-types.json', json(webTypes(sources))],
    ...(frameworks.length > 0 ? [['editor/elements.d.ts', elementMap(sources)] as const] : []),
    ...frameworks.map((name) => [`editor/${name}.d.ts`, FRAMEWORK_TYPES[name]] as const),
  ]);
}
