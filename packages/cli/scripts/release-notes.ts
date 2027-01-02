/** GitHub Releases に載せる説明を、CHANGELOG.md から作って標準出力に書く。 */
import { changesBetween } from '../src/changes.ts';
import { releaseUrl } from '../src/command.ts';
import { VERSION } from '../src/version.ts';

const text = changesBetween(undefined, VERSION).find(({ version }) => version === VERSION)?.text;
if (!text) throw new Error(`CHANGELOG.md に ${VERSION} の項目がありません`);
console.log(`${text}

### 使い方

\`\`\`sh
npx ${releaseUrl(VERSION)} add button   # 必要な部品だけをコピーする
npm install ${releaseUrl(VERSION)}      # パッケージとして使う
\`\`\`

更新の方法は[更新を受け取る](https://github.com/Nagatani/Letforge/blob/main/docs/update.md)を見てください。`);
