import {
  ApprovalStamps, Badge, Button, Combobox, ConfirmDialog, DatePicker, DescriptionList, DocumentSheet, FileUpload, FormSection,
  LedgerTable, NumberInput, PageHeader, SegmentedControl, Stepper, Textarea, TextInput, Timeline, useToast,
  type LedgerColumn, type TimelineItem,
} from '@letforge/kit/react';
import { useState } from 'react';

interface Line {
  name: string;
  quantity: number;
  price: number;
}

const DEPARTMENTS = [
  { value: '総務部', label: '総務部', keywords: 'そうむぶ' },
  { value: '経理部', label: '経理部', keywords: 'けいりぶ' },
  { value: '営業第一部', label: '営業第一部', description: '東日本', keywords: 'えいぎょう' },
  { value: '営業第二部', label: '営業第二部', description: '西日本', keywords: 'えいぎょう' },
];
const STEPS = [
  { id: 'draft', label: '入力' },
  { id: 'confirm', label: '確認' },
  { id: 'approve', label: '決裁' },
];
const yen = (value: number) => value.toLocaleString('ja-JP');
const COLUMNS: LedgerColumn<Line>[] = [
  { id: 'name', header: '品名', width: '13em', cell: (row) => row.name },
  { id: 'quantity', header: '数量', align: 'number', cell: (row) => yen(row.quantity) },
  { id: 'price', header: '単価', align: 'number', cell: (row) => yen(row.price) },
  { id: 'amount', header: '金額', align: 'number', cell: (row) => yen(row.quantity * row.price) },
];

/** 入力 → 確認 → 決裁と進む、お固めの業務画面の例。 */
export function ApplicationPage() {
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [asking, setAsking] = useState(false);
  const [title, setTitle] = useState('業務用パソコンの更新について');
  const [department, setDepartment] = useState('営業第一部');
  const [date, setDate] = useState('2026-05-15');
  const [kind, setKind] = useState('設備費');
  const [quantity, setQuantity] = useState<number | null>(12);
  const [price, setPrice] = useState<number | null>(148000);
  const [reason, setReason] = useState('現行機の保守が 6 月末に終了するため、更新します。');
  const [files, setFiles] = useState<File[]>([]);

  const lines: Line[] = [
    { name: 'ノートパソコン 14 型', quantity: quantity ?? 0, price: price ?? 0 },
    { name: '初期設定作業', quantity: 1, price: 180000 },
  ];
  const subtotal = lines.reduce((sum, row) => sum + row.quantity * row.price, 0);
  const tax = Math.floor(subtotal * 0.1);
  const done = step === 3;
  const ready = title.trim() !== '' && department !== '' && date !== '' && Boolean(quantity && price);

  const history: TimelineItem[] = [
    ...(done ? [{ id: 'approve', time: '4 月 2 日 10:05', title: '高橋 部長が決裁', tone: 'success' as const }] : []),
    { id: 'check', time: '4 月 1 日 16:40', title: '鈴木 課長が承認', tone: 'success' },
    { id: 'draft', time: '4 月 1 日 9:30', title: '佐藤 花子が起案' },
  ];

  return (
    <div className="stack-lg">
      <PageHeader
        variant="band"
        eyebrow="電子決裁"
        title="稟議書"
        status={<Badge variant={done ? 'success' : 'warning'}>{done ? '決裁済み' : step === 0 ? '下書き' : '決裁待ち'}</Badge>}
        description="プリセットを Formal、Classic、Wa のどれかにすると、書類らしい見た目になります。"
        meta={[{ label: '文書番号', value: 'GA-2026-0412' }, { label: '起案日', value: '2026/04/01' }]}
      />
      <Stepper variant="arrow" steps={STEPS} current={step} onStepClick={done ? undefined : setStep} />

      {step === 0 ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) setStep(1);
          }}
        >
          <FormSection number="1" title="件名と所属" requirement="required" headingLevel={2}>
            <TextInput label="件名" value={title} onValueChange={setTitle} error={title.trim() ? undefined : '件名を入力してください'} />
            <Combobox label="所属" options={DEPARTMENTS} value={department} onValueChange={setDepartment} />
          </FormSection>
          <FormSection number="2" title="購入の内容" requirement="required" headingLevel={2} description="金額は税抜きで入力します。">
            <SegmentedControl label="予算区分" value={kind} onValueChange={setKind} options={['設備費', '消耗品費', '修繕費'].map((value) => ({ value, label: value }))} />
            <NumberInput label="数量" unit="台" min={1} max={999} value={quantity} onValueChange={setQuantity} />
            <NumberInput label="単価" unit="円" min={0} step={1000} value={price} onValueChange={setPrice} />
            <DatePicker label="希望納期" era min="2026-04-01" value={date} onValueChange={setDate} />
          </FormSection>
          <FormSection number="3" title="理由と添付" requirement="optional" headingLevel={2}>
            <Textarea label="理由" value={reason} onValueChange={setReason} />
            <FileUpload
              label="見積書"
              description="PDF か画像、1 つ 5 MB まで"
              accept=".pdf,image/*"
              maxSize={5 * 1024 * 1024}
              multiple
              value={files}
              onValueChange={setFiles}
              onReject={() => toast({ variant: 'danger', title: '受け付けられないファイルがあります', sound: false })}
            />
          </FormSection>
          <div className="row">
            <Button type="submit" disabled={!ready}>
              確認へ進む
            </Button>
          </div>
        </form>
      ) : (
        <>
          <DocumentSheet
            variant="form"
            title={title}
            reference="文書番号 GA-2026-0412"
            watermark={done ? undefined : '案'}
            aside={
              <ApprovalStamps
                size="sm"
                heading="決裁"
                slots={[
                  { id: 'director', role: '部長', ...(done ? { name: '高橋', date: '26.4.2' } : {}) },
                  { id: 'manager', role: '課長', name: '鈴木', date: '26.4.1' },
                  { id: 'staff', role: '担当', name: '佐藤', date: '26.4.1' },
                ]}
              />
            }
          >
            <div className="stack-lg">
              <DescriptionList
                columns={2}
                items={[
                  { term: '所属', description: department },
                  { term: '希望納期', description: date.replaceAll('-', '/') },
                  { term: '予算区分', description: kind },
                  { term: '添付', description: files.length > 0 ? `${files.length} 件` : 'なし' },
                  { term: '理由', description: reason || '—', wide: true },
                ]}
              />
              <LedgerTable
                caption="購入の内訳"
                unit="単位：円"
                numbered
                columns={COLUMNS}
                rows={lines}
                rowKey={(row) => row.name}
                totals={[
                  { label: '小計', value: yen(subtotal) },
                  { label: '消費税（10%）', value: yen(tax) },
                  { label: '合計', value: yen(subtotal + tax), strong: true },
                ]}
              />
            </div>
          </DocumentSheet>
          <Timeline variant="ledger" size="sm" label="経過" items={history} />
          <div className="row">
            <Button variant="outline" onClick={() => setStep(done ? 0 : step - 1)}>
              {done ? '最初からやり直す' : '戻る'}
            </Button>
            {!done && <Button sound={step === 1 ? 'send' : undefined} onClick={() => (step === 1 ? setStep(2) : setAsking(true))}>{step === 1 ? '提出する' : '決裁する'}</Button>}
          </div>
        </>
      )}
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setStep(3);
          toast({ variant: 'success', title: '決裁しました', sound: 'stamp' });
        }}
        title="この稟議を決裁しますか"
        description={`合計 ${yen(subtotal + tax)} 円の購入手続きに進みます。`}
        confirmLabel="決裁する"
      />
    </div>
  );
}
