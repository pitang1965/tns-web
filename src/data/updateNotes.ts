// 更新情報（更新カテゴリの定義は CONTEXT.md、設計判断は docs/adr/0004-update-notes-in-repo.md を参照）
//
// 運用ルール: ユーザーに関係する変更（新機能・不具合修正・その他変更）だけを、
// 一般ユーザー向けの平易な日本語で記述する。内部のリファクタリングや管理者専用の
// 変更は掲載しない。新しい変更は配列の先頭に、日付（YYYY-MM-DD）グループで追加する。

export type UpdateCategory = 'new' | 'fix' | 'other';

export type UpdateItem = {
  category: UpdateCategory;
  text: string;
  /** 関連ページへのリンク（任意。1項目につき1つまで） */
  href?: string;
  /** リンクの表示ラベル（省略時は「詳細」） */
  linkLabel?: string;
};

export type UpdateEntry = {
  /** YYYY-MM-DD。文字列比較がそのまま日付比較になるため比較キーにも使う */
  date: string;
  items: UpdateItem[];
};

export const updateCategoryLabel: Record<UpdateCategory, string> = {
  new: '新機能',
  fix: '不具合修正',
  other: 'その他変更',
};

// 新しい順（先頭が最新）に並べる
export const updateNotes: UpdateEntry[] = [
  {
    date: '2026-12-12',
    items: [
      {
        category: 'new',
        text: '車中泊スポットを都道府県から探せるようになりました。都道府県ごとのページで、その県のスポットを道の駅・RVパークなどの種類別に一覧でき、料金や住所もまとめて確認できます。車中泊マップの「地図表示」「一覧表示」の右にある「都道府県から探す」から開けます。',
        href: '/shachu-haku/pref',
        linkLabel: '都道府県から探す',
      },
      {
        category: 'new',
        text: '車中泊スポットの詳細ページに「近くの車中泊スポット」を追加しました。近い順に5件、種類・料金・おおよその距離とあわせて表示します。満車や車中泊禁止だったときに、次の候補を探すのに便利です。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-11-09',
    items: [
      {
        category: 'new',
        text: 'Androidアプリから車中泊スポットの詳細などのWebページを開いたとき、画面の上部に「アプリに戻る」が表示されるようになりました。押すとアプリに戻れます。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-10-13',
    items: [
      {
        category: 'new',
        text: '車中泊スポットのキーワード検索で、「その他設備」の内容でも絞り込めるようになりました。これまでの名称・都道府県・住所・備考に加えて検索対象になります。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-09-22',
    items: [
      {
        category: 'new',
        text: '車中泊スポットの一覧画面に、Androidアプリへの案内を追加しました。Android端末でご覧の場合、「車中泊スポットをアプリで探す」ボタンが表示され、Google Playのアプリページを開けます。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-09-13',
    items: [
      {
        category: 'fix',
        text: 'ログイン方法を変えると、ご自身で作った旅程が見つからなくなる問題を修正しました。これまでは Google・LINE・メールアドレスのどれでログインしたかによって、同じ方にも別々の旅程が表示されていました。今後は認証済みのメールアドレスが同じであれば、どのログイン方法でも同じ旅程をご覧いただけます。以前に作った旅程が見当たらなかった方は、もう一度ご確認ください。',
        href: '/itineraries',
        linkLabel: '旅程一覧',
      },
      {
        category: 'other',
        text: '退会時に削除されるデータの範囲を広げました。旅程に加えて、現地報告とアズキの記録も、ログイン方法を問わず削除されるようになりました。なお、車中泊スポットの投稿はアカウントと結び付けずにお預かりしているため、自動削除の対象には含まれません。削除をご希望の場合はお問い合わせ窓口までご連絡ください。あわせて、ログイン方法ごとにアカウントが分かれていることと、退会操作はログイン方法ごとに必要であることを、プライバシーポリシーと利用規約に明記しました。',
        href: '/privacy',
        linkLabel: 'プライバシーポリシー',
      },
    ],
  },
  {
    date: '2026-09-02',
    items: [
      {
        category: 'new',
        text: '旅程の編集画面で、予算の合計が分かるようになりました。その日の合計と旅程全体の合計を、入力済みの金額から自動で計算して表示します。金額を入れていない立ち寄り先は件数と一覧で確認でき、選ぶとその場所へ移動できます。あくまで入力済みの分だけの合計で、保存も公開もされない目安の表示です。なお、新しく追加した立ち寄り先の予算欄は、これまでの「0」ではなく空欄で始まるようになりました。',
        href: '/itineraries',
        linkLabel: '旅程一覧',
      },
    ],
  },
  {
    date: '2026-08-23',
    items: [
      {
        category: 'new',
        text: '旅程の目次をまとめてコピーできるようになりました。目次の見出しにあるコピーボタンを押すと、日付・メモ・立ち寄り先の一覧が文章の形でコピーされ、メモ帳やメッセージにそのまま貼り付けられます。目次が表示されるパソコンなど画面の広い端末でご利用いただけます（スマートフォンでは目次が表示されないため使えません）。',
        href: '/itineraries',
        linkLabel: '旅程一覧',
      },
    ],
  },
  {
    date: '2026-08-22',
    items: [
      {
        category: 'new',
        text: '車中泊スポットの詳細ページに「現地報告」を追加しました。実際に訪れた方が、見聞きしたことを書き残せます。表示されるのは匿名のニックネームと訪問年月だけで、本名・メールアドレスや投稿した日時は公開されません。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-08-15',
    items: [
      {
        category: 'new',
        text: 'AIで旅程の下書きを作る機能で、目的地・経由地の順番をドラッグで並び替えられるようになりました。この機能は現在、一部の方への先行提供中です。',
        href: '/itineraries/generate',
        linkLabel: 'AIで下書き',
      },
    ],
  },
  {
    date: '2026-08-12',
    items: [
      {
        category: 'new',
        text: '車高（高さ制限）で車中泊スポットを絞り込めるようになりました。ハイエースなど背の高い車で、立体駐車場のように高さ制限のあるスポットを避けられます。各スポットには「高さ制限なし」「高さ○○cm」などのバッジも表示されます。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-08-04',
    items: [
      {
        category: 'new',
        text: 'LINEアカウントでログインできるようになりました。ログイン画面で「LINEでログイン」を選べます。',
      },
    ],
  },
  {
    date: '2026-07-31',
    items: [
      {
        category: 'new',
        text: '出発地・目的地・泊数・好みから、実在の車中泊スポットを軸にした旅程の下書きをAIが作る機能を追加しました。現在は一部の方への先行提供で、順次ご利用いただけるようにしていく予定です。',
        href: '/itineraries/generate',
        linkLabel: 'AIで下書き',
      },
    ],
  },
  {
    date: '2026-07-27',
    items: [
      {
        category: 'other',
        text: '車中泊マップのクイックフィルタの距離を見直しました。「トイレ300m以内」「コンビニ300m以内」「入浴施設1000m以内」で絞り込めます。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
      {
        category: 'fix',
        text: '約100件の車中泊スポットで、トイレまでの距離が未登録だった情報を補完しました（主にRVパークなど施設内にトイレがあるスポット）。これにより、トイレの距離で絞り込んだ際に表示されるようになりました。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-07-14',
    items: [
      {
        category: 'other',
        text: '車中泊マップの絞り込みUIを整理し、特にスマホで見やすく・使いやすくしました。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-07-08',
    items: [
      {
        category: 'new',
        text: '車中泊スポットの検索で、スポットの種別（道の駅・RVパークなど）を複数選択して絞り込めるようにしました。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
      {
        category: 'new',
        text: '車中泊スポットの検索に「入浴施設までの距離」での絞り込みを追加しました（クイックフィルタの「入浴施設200m以内」、または詳細フィルターから指定できます）。',
        href: '/shachu-haku',
        linkLabel: '車中泊マップ',
      },
    ],
  },
  {
    date: '2026-06-19',
    items: [
      {
        category: 'new',
        text: '更新情報(リリースノート)機能を追加しました。',
        href: '/updates',
        linkLabel: '更新情報',
      },
      {
        category: 'new',
        text: '退会（アカウント削除）ができるようになりました。',
        href: '/account',
        linkLabel: 'アカウント設定',
      },
      {
        category: 'other',
        text: '公開されている旅程（みんなの旅程）で、作成者を匿名のニックネームで表示するようにし、プライバシーを強化しました。',
        href: '/itineraries',
        linkLabel: '旅程一覧',
      },
    ],
  },
  {
    date: '2026-06-17',
    items: [
      {
        category: 'other',
        text: '車中泊スポットの登録数が1900件を突破しました。',
      },
    ],
  },
  {
    date: '2026-06-15',
    items: [
      {
        category: 'new',
        text: 'スマホのホーム画面にアプリとして追加できる案内を表示するようにしました。',
      },
    ],
  },
  {
    date: '2026-06-13',
    items: [
      {
        category: 'other',
        text: 'ログイン前のトップページのデザインと説明を見直し、より分かりやすくしました。',
      },
    ],
  },
  {
    date: '2026-06-10',
    items: [
      {
        category: 'new',
        text: 'スポット診断の結果から、条件に合う車中泊スポットの一覧へ直接移動できるようにしました。',
        href: '/shachu-haku/shindan',
        linkLabel: 'スポット診断',
      },
      {
        category: 'other',
        text: 'スポット診断の選択肢の説明文を、より分かりやすく改善しました。',
      },
    ],
  },
  {
    date: '2026-06-09',
    items: [
      {
        category: 'new',
        text: '旅程編集の「場所（検索）」で、場所や施設の名前を入力すると候補が表示される、オートコンプリート機能を追加しました。',
      },
    ],
  },
];

/** 最新の更新日（更新がなければ null）。未読バッジの比較に使う */
export const latestUpdateDate: string | null = updateNotes[0]?.date ?? null;
