type BucketListPromptProps = {
  id: string;
  title: string;
  dates: (string | null)[];
};

// 終了日を過ぎた旅程は「やりたいこと」ではないので出さない。日付のない旅程は出す
function hasEnded(dates: (string | null)[], today: string) {
  const days = dates.filter((d): d is string => !!d).map((d) => d.slice(0, 10));
  return days.length > 0 && days.every((d) => d < today);
}

/** やりたいことリストの案内（CONTEXT.md）。作成者本人にだけ出す前提で呼ぶ */
export function BucketListPrompt({ id, title, dates }: BucketListPromptProps) {
  // sv-SE は YYYY-MM-DD 形式。端末のローカル日付で比べる
  const today = new Date().toLocaleDateString('sv-SE');
  if (hasEnded(dates, today)) return null;

  const params = new URLSearchParams({
    add: title,
    cat: 'travel',
    memo: `車旅のしおりの旅程: https://tabi.over40web.club/itineraries/${id}`,
  });

  return (
    <p className="mt-6 text-sm text-muted-foreground">
      <a
        href={`https://yaritai.over40web.club/?${params}`}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-4 hover:text-foreground"
      >
        この旅程を「死ぬまでにやりたいことリスト」にも載せておきますか？（同じ作者のアプリ）→
      </a>
    </p>
  );
}
