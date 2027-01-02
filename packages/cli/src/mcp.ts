/**
 * `letforge mcp`。AI の道具（Claude Code、Cursor、VS Code など）に、部品の説明と検査を渡す MCP サーバー。
 * 標準入出力で、1 行に 1 つの JSON をやり取りする。依存を増やさないよう、使う範囲だけを自前で書いている。
 */
import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { VERSION } from './version.ts';

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** 読むだけで、ファイルを変えない道具か。 */
  run: (args: Record<string, unknown>) => string;
}

/** 対応している手順の版。知らない版を求められたら、先頭の版を返す。 */
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

type Id = string | number | null;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 1 つのメッセージに答える。通知なら `undefined`。 */
export function respond(message: unknown, tools: readonly McpTool[]): object | undefined {
  const fail = (id: Id, code: number, text: string) => ({ jsonrpc: '2.0', id, error: { code, message: text } });
  if (!isObject(message) || message.jsonrpc !== '2.0') return fail(null, -32600, 'JSON-RPC 2.0 の形式ではありません');
  const { id, method, params } = message as { id?: Id; method?: unknown; params?: unknown };
  if (id === undefined || typeof method !== 'string') return undefined;
  const input = isObject(params) ? params : {};
  const ok = (result: object) => ({ jsonrpc: '2.0', id, result });
  switch (method) {
    case 'initialize':
      return ok({
        protocolVersion: PROTOCOLS.includes(input.protocolVersion as string) ? input.protocolVersion : PROTOCOLS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'letforge', version: VERSION },
        instructions: '画面を作る前に guide を読み、使う部品だけを show_component で調べる。書いたあとは check を実行し、「必須」の指摘をなくす。',
      });
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: tools.map(({ run: _, ...tool }) => ({ ...tool, annotations: { readOnlyHint: true, openWorldHint: false } })) });
    case 'tools/call': {
      const tool = tools.find(({ name }) => name === input.name);
      if (!tool) return fail(id, -32602, `道具が見つかりません: ${String(input.name)}`);
      try {
        return ok({ content: [{ type: 'text', text: tool.run(isObject(input.arguments) ? input.arguments : {}) }] });
      } catch (error) {
        // 引数の誤りなどは、AI が読んで直せるように結果として返す
        return ok({ content: [{ type: 'text', text: (error as Error).message }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `対応していない操作です: ${method}`);
  }
}

export function serve(tools: readonly McpTool[], input: Readable = process.stdin, output: Writable = process.stdout): void {
  createInterface({ input, crlfDelay: Infinity }).on('line', (line) => {
    if (!line.trim()) return;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON を読めません' } })}\n`);
      return;
    }
    const answer = respond(message, tools);
    if (answer) output.write(`${JSON.stringify(answer)}\n`);
  });
}
