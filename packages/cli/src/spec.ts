/**
 * 部品 1 つ分の説明（props・イベント・見本・使い分け）を、原本から取り出す。
 * `letforge show`、公開ページの llms.txt、MCP、エディタの補完データは、すべてここから作る。
 */
import { COMPONENTS, type ComponentName } from '../../kit/src/core/components.ts';
import { SOUND_EVENTS } from '../../kit/src/core/events.ts';
import { ICON_ROLES } from '../../kit/src/core/icons.ts';
import { EXAMPLES, MATURITY_LABELS, maturityOf, USAGE } from '../../trellislet/src/guidelines/index.ts';
import { elementName, pascal } from './names.ts';
import type { Sources } from './plan.ts';

export interface PropSpec {
  name: string;
  type: string;
  required?: boolean;
  default?: string;
  description?: string;
}

export interface ElementSpec {
  tag: string;
  className: string;
  /** クラスのコメント。Markdown。 */
  description: string;
  /** `name` はプロパティ、`attribute` は HTML に書く属性。 */
  props: Array<PropSpec & { attribute: string }>;
  events: Array<{ name: string; detail?: string }>;
  slots: string[];
  cssVars: string[];
}

export interface ComponentSpec {
  name: ComponentName;
  label: string;
  status: string;
  summary: string;
  use?: string;
  avoid?: string;
  react: { name: string; props: PropSpec[]; /** ほかに受け取る属性。 */ inherits?: string; /** props に出てくる型。 */ types?: string; example: string };
  elements: ElementSpec[];
  elementExample?: string;
  keys?: Array<[key: string, action: string]>;
  sounds: string[];
  icons: string[];
}

const clean = (comment: string) =>
  comment
    .replace(/^\/\*\*|\*\/$/g, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\* ?/, ''))
    .join('\n')
    .trim();

/** 整形済みの `  name?: type;` の並びを読む。2 文字下げた行が、項目の始まり。 */
function members(body: string): PropSpec[] {
  const found: PropSpec[] = [];
  for (const [, comment, quoted, plain, optional, type] of body.matchAll(/(?:^ {2}(\/\*\*[\s\S]*?\*\/)\n)?^ {2}(?:'([\w-]+)'|(\w+))(\?)?: ([\s\S]*?);$(?=\n {2}\S|\n\n|\n?$(?![\s\S]))/gm)) {
    found.push({
      name: (quoted ?? plain)!,
      type: type!.replace(/\s*\n\s*(?:\| )?/g, (gap) => (gap.includes('|') ? ' | ' : ' ')).replace(/^ \| /, '').trim(),
      ...(!optional && { required: true }),
      ...(comment && { description: clean(comment) }),
    });
  }
  return found;
}

const interfaceOf = (source: string, name: string) => new RegExp(`^export interface ${name}\\b([^{]*)\\{\\n([\\s\\S]*?)^\\}`, 'm').exec(source);
const quotedNames = (text: string) => [...text.matchAll(/'([^']+)'/g)].map(([, name]) => name!);

function reactSpec(sources: Sources, name: ComponentName): ComponentSpec['react'] {
  const title = pascal(name);
  const read = (component: string) => sources.get(`trellislet/src/components/${component}.tsx`) ?? '';
  const collect = (component: string): { props: PropSpec[]; inherits: string[] } => {
    const [, header = '', body = ''] = interfaceOf(read(component), `${component}Props`) ?? [];
    const result = { props: members(body), inherits: [] as string[] };
    for (const [, kind, other, names = ''] of header.matchAll(/(Pick|Omit)<(\w+)Props(?:,\s*((?:'[^']+'(?:\s*\|\s*)?)+))?>/g)) {
      const from = collect(other!);
      const listed = quotedNames(names);
      const own = new Set(result.props.map((prop) => prop.name));
      result.props.push(...from.props.filter((prop) => listed.includes(prop.name) === (kind === 'Pick') && !own.has(prop.name)));
      if (kind === 'Omit') result.inherits.push(...from.inherits);
    }
    const element = /ComponentPropsWithRef<'(\w+)'>/.exec(header)?.[1];
    if (element) result.inherits.push(`<${element}> の属性`);
    else if (header.includes('HTMLAttributes<')) result.inherits.push('HTML の共通の属性');
    return result;
  };
  const component = title === 'Toast' ? 'ToastProvider' : title;
  const base = title === 'Toast' ? { props: members(interfaceOf(read('Toast'), 'ToastProviderProps')?.[2] ?? ''), inherits: [] } : collect(title);
  // 音などの配線で増えるもの
  const wired = members(interfaceOf(sources.get(`kit/src/react/${title}.tsx`) ?? '', `${title}Props`)?.[2] ?? '');
  const docs = EXAMPLES[title]?.props ?? {};
  const describe = (prop: string) => docs[prop] ?? Object.entries(docs).find(([key]) => key.split(' / ').includes(prop))?.[1];
  const defaults = new Map(
    [...(new RegExp(`^export function ${title}\\b[^(]*\\(\\{([\\s\\S]*?)\\n?\\}(?:, \\w+)?: `, 'm').exec(read(title))?.[1] ?? '').matchAll(/(\w+)(?:: \w+)? = ('[^']*'|[\w.-]+)(?=,|\s*$)/g)].map(([, prop, value]) => [prop!, value!]),
  );
  const props = [...base.props, ...wired.filter(({ name: prop }) => !base.props.some((item) => item.name === prop)).map((prop) => ({ ...prop, description: `${prop.description ?? ''}（--with-sound で入れたとき）` }))].map((prop) => {
    const description = prop.description ?? describe(prop.name);
    return { ...prop, ...(defaults.has(prop.name) && { default: defaults.get(prop.name)! }), ...(description && { description }) };
  });

  // props の型に出てくる、同じファイルの型
  const types = new Map<string, string>();
  const source = read(title);
  const visit = (text: string) => {
    for (const [word] of text.matchAll(/\b[A-Z]\w+\b/g)) {
      if (types.has(word) || word === `${title}Props`) continue;
      const block = new RegExp(`^export (?:interface ${word}\\b[^{]*\\{\\n[\\s\\S]*?^\\}|type ${word}\\b[\\s\\S]*?;$)`, 'm').exec(source)?.[0];
      if (!block) continue;
      types.set(word, block.replace(/^export /, ''));
      visit(block);
    }
  };
  visit(title === 'Toast' ? 'ToastOptions' : props.map(({ type }) => type).join('\n'));

  return {
    name: component,
    props,
    ...(base.inherits.length > 0 && { inherits: [...new Set(base.inherits)].join('、') }),
    ...(types.size > 0 && { types: [...types.values()].join('\n\n') }),
    example: EXAMPLES[title]?.react ?? '',
  };
}

const kebab = (prop: string) => prop.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

/** `{ a: 1, b: 'x, y' }` の中身を、項目ごとに分ける。 */
function entries(literal: string): Array<[string, string]> {
  const found: Array<[string, string]> = [];
  for (const [, key, value] of literal.matchAll(/(\w+):\s*('(?:[^'\\]|\\.)*'|\[[^\]]*\]|\{[^}]*\}|[^,\n}]+)/g)) found.push([key!, value!.trim()]);
  return found;
}

/** イベントの `detail` の型。プロパティの値ならその型、そうでなければ項目の名前から決める。 */
const DETAIL_TYPES: Readonly<Record<string, string>> = {
  value: 'string',
  start: 'string',
  end: 'string',
  page: 'number',
  id: 'string',
  index: 'number',
  open: 'boolean',
  files: 'File[]',
  file: 'File',
  rejected: 'Array<{ file: File; reason: string }>',
  reason: 'string',
  query: 'string',
  variant: 'string',
  sort: "{ key: string; direction: 'asc' | 'desc' } | null",
  selected: "Array<string | number> | 'all'",
  expanded: 'string[]',
  hidden: 'string[]',
  pressed: 'boolean',
  waitUntil: '(promise: Promise<unknown>) => void',
};

/** 1 つのファイルで登録している、すべての要素。 */
export function elementSpecs(source: string): ElementSpec[] {
  const globals = new Map([...source.matchAll(/^\s+'(tl-[\w-]+)': (\w+);/gm)].map(([, tag, name]) => [name!, tag!]));
  return [...source.matchAll(/^(\/\*\*(?:(?!\*\/)[\s\S])*\*\/\n)?export (?:abstract )?class (\w+) extends \w+ \{\n([\s\S]*?)^\}/gm)].flatMap(([, comment = '', className, body]) => {
    const tag = globals.get(className!) ?? new RegExp(`\\b${className}\\.define\\('(tl-[\\w-]+)'\\)`).exec(source)?.[1];
    if (!tag) return [];
    const types = new Map([...body!.matchAll(/(?:^ {2}\/\*\*(?<doc>(?:(?!\*\/)[\s\S])*)\*\/\n)?^ {2}declare (?<name>\w+): (?<type>.*);$/gm)].map(({ groups }) => [groups!.name!, groups!]));
    const block = (name: string) => new RegExp(`static override ${name} = \\{([\\s\\S]*?)\\};`).exec(body!)?.[1] ?? '';
    const props = [...entries(block('props')), ...entries(block('data')).map(([prop, value]): [string, string] => [prop, value === 'undefined' ? '' : value])].map(([prop, value]) => {
      const known = types.get(prop);
      const accessor = new RegExp(`^ {2}(?:override )?get ${prop}\\(\\): (.+?) \\{$`, 'm').exec(body!)?.[1];
      const inferred = /^(?:true|false)$/.test(value) ? 'boolean' : /^-?[\d.]+$/.test(value) ? 'number' : value.startsWith("'") ? 'string' : 'unknown';
      const description = known?.doc && clean(`/**${known.doc}*/`);
      return { name: prop, attribute: kebab(prop), type: known?.type ?? accessor ?? inferred, ...(value && value !== "''" && value !== 'false' && { default: value }), ...(description && { description }) };
    });
    const events = new Map<string, string>();
    for (const [, name, literal] of body!.matchAll(/this\.emit\((?:open \? )?'(tl-[\w-]+)'(?:,\s*(\{[^{}]*(?:\([^)]*\)[^{}]*)?\}))?/g)) {
      const keys = (literal ?? '').slice(1, -1).split(/,(?![^(]*\))/).map((part) => part.trim()).filter(Boolean);
      const typesOf = new Map<string, string>();
      for (const part of keys) {
        const [key = '', value = key] = part.split(/:\s*(.*)/s);
        const own = /^this\.(\w+)$/.exec(value)?.[1];
        const ownType = own && props.find((item) => item.name === own)?.type;
        // 前の値は、今の値と同じ型
        const type = value.includes('.map(') ? 'string[]' : key === 'previous' ? [...typesOf.values()][0] : (ownType ?? DETAIL_TYPES[key]);
        typesOf.set(key, type ?? 'unknown');
      }
      const detail = [...typesOf].map(([key, type]) => `${key}: ${type}`);
      if (!events.get(name!)) events.set(name!, detail.length > 0 ? `{ ${detail.join('; ')} }` : '');
    }
    if (/'tl-open' : 'tl-close'/.test(body!) && !events.has('tl-close')) events.set('tl-close', '');
    for (const [name] of (/イベント：([^\n]*)/.exec(comment)?.[1] ?? '').matchAll(/(?<=`)tl-[\w-]+(?=`)/g)) if (!events.has(name)) events.set(name, '');
    const slots = [...new Set([...body!.matchAll(/<slot(?:\s+name="([\w-]+)")?[\s>]|h\('slot'(?:, \{ name: '([\w-]+)')?/g)].map((match) => match[1] ?? match[2] ?? ''))].sort();
    const styles = /const styles = \/\* css \*\/ `([\s\S]*?)`;/.exec(source)?.[1] ?? '';
    return [
      {
        tag,
        className: className!,
        description: clean(comment.trim()),
        props,
        events: [...events].map(([name, detail]) => ({ name, ...(detail && { detail }) })),
        slots,
        cssVars: [...new Set([...styles.matchAll(/var\((--tl-[\w-]+)/g)].map((match) => match[1]!))].sort(),
      },
    ];
  });
}

/** ショーケースのための印を除き、JSON の属性を読みやすくする。 */
const tidy = (html: string) =>
  html.replace(/ class="dx-[^"]*"/g, '').replace(/="([^"]*&quot;[^"]*)"/g, (whole, value: string) => (value.includes("'") ? whole : `='${value.replaceAll('&quot;', '"')}'`));

/** 部品 1 つ分の説明。 */
export function componentSpec(sources: Sources, name: ComponentName): ComponentSpec {
  const title = pascal(name);
  const { label, events, roles, related } = COMPONENTS[name];
  const example = EXAMPLES[title];
  const usage = USAGE[title];
  const element = example?.element ? tidy(example.element) : example?.elementCode;
  return {
    name,
    label,
    status: MATURITY_LABELS[maturityOf(title)],
    summary: example?.summary ?? '',
    ...(usage && { use: usage.use, ...(usage.avoid && { avoid: usage.avoid }) }),
    react: reactSpec(sources, name),
    elements: elementSpecs(sources.get(`trellislet/src/web-components/${elementName(name)}.ts`) ?? '').map((element) => ({
      ...element,
      // React 版と同じ名前なら、意味も同じ
      props: element.props.map((prop) => (prop.description || !example?.props[prop.name] ? prop : { ...prop, description: example.props[prop.name]! })),
    })),
    ...(element && { elementExample: element }),
    ...(example?.keys && { keys: example.keys }),
    sounds: [...new Set(events.map((event) => SOUND_EVENTS[event]))],
    icons: [...new Set([...roles.map((role) => ICON_ROLES[role]), ...related])],
  };
}
