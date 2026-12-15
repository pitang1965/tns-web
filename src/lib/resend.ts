import { getPrimaryAppBaseUrl } from '@/lib/appBaseUrl';
import { logger } from '@/lib/logger';
import {
  formatAnswers,
  type FieldReportAnswers,
} from '@/data/schemas/fieldReport';

// ユーザー入力をメールHTMLに埋め込む前のエスケープ。
// 未エスケープだと管理者宛メールに任意のHTML(偽リンク等)を注入できてしまう
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type EmailData = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: {
    email: string;
    name?: string;
  };
};

type ResendResponse = {
  success: boolean;
  message?: string;
  error?: string;
  isConfigError?: boolean;
};

// Resendの from は "名前 <email>" の文字列形式。表示名がなければアドレスのみ。
function formatFrom(from: { email: string; name?: string }): string {
  return from.name ? `${from.name} <${from.email}>` : from.email;
}

export class ResendClient {
  private apiKey: string;
  private baseUrl = 'https://api.resend.com';
  private defaultFrom: { email: string; name?: string };

  constructor(apiKey: string, defaultFromEmail: string, defaultFromName?: string) {
    this.apiKey = apiKey;
    this.defaultFrom = {
      email: defaultFromEmail,
      name: defaultFromName,
    };
  }

  async sendEmail(emailData: EmailData): Promise<ResendResponse> {
    if (!this.apiKey) {
      return {
        success: false,
        error: 'メール送信サービスのAPIキーが設定されていません',
        isConfigError: true,
      };
    }

    try {
      const payload = {
        from: formatFrom(emailData.from || this.defaultFrom),
        to: [emailData.to],
        subject: emailData.subject,
        text: emailData.text,
        html:
          emailData.html || escapeHtml(emailData.text).replace(/\n/g, '<br>'),
      };

      const response = await fetch(`${this.baseUrl}/emails`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;

        if (status === 401 || status === 403) {
          logger.error(
            new Error(`[Resend] 認証エラー (HTTP ${status}): APIキーが無効です`),
            { status, to: emailData.to },
          );
          return {
            success: false,
            error:
              'メール送信サービスの認証に失敗しました。APIキーを確認してください。',
            isConfigError: true,
          };
        }

        if (status === 400 || status === 422) {
          logger.error(
            new Error(`[Resend] バリデーションエラー (HTTP ${status})`),
            { status, to: emailData.to, detail: errorData.message },
          );
          return {
            success: false,
            error: `メール送信のパラメータが不正です: ${errorData.message || '送信元アドレスやドメインの設定を確認してください'}`,
            isConfigError: true,
          };
        }

        if (status === 429) {
          logger.warn(`[Resend] レート制限 (HTTP ${status})`, {
            to: emailData.to,
          });
          return {
            success: false,
            error:
              'メール送信のレート制限に達しました。しばらく時間をおいて再度お試しください。',
          };
        }

        logger.error(new Error(`[Resend] メール送信失敗 (HTTP ${status})`), {
          status,
          to: emailData.to,
          detail: errorData.message,
        });
        return {
          success: false,
          error: `メール送信に失敗しました (HTTP ${status})`,
        };
      }

      return {
        success: true,
        message: 'Email sent successfully',
      };
    } catch (error) {
      logger.error(
        error instanceof Error
          ? error
          : new Error('[Resend] ネットワークエラー'),
        { to: emailData.to },
      );
      return {
        success: false,
        error: 'メール送信サービスへの接続に失敗しました',
      };
    }
  }

  async sendContactForm(data: {
    name: string;
    email: string;
    subject: string;
    message: string;
    adminEmail: string;
  }): Promise<ResendResponse> {
    const emailHtml = `
      <h2>新しいお問い合わせ</h2>
      <p><strong>お名前:</strong> ${escapeHtml(data.name)}</p>
      <p><strong>メールアドレス:</strong> ${escapeHtml(data.email)}</p>
      <p><strong>件名:</strong> ${escapeHtml(data.subject)}</p>
      <p><strong>メッセージ:</strong></p>
      <p>${escapeHtml(data.message).replace(/\n/g, '<br>')}</p>
      <hr>
      <p><small>このメールは車旅のしおりのお問い合わせフォームから送信されました。</small></p>
    `;

    const emailText = `
新しいお問い合わせ

お名前: ${data.name}
メールアドレス: ${data.email}
件名: ${data.subject}

メッセージ:
${data.message}

---
このメールは車旅のしおりのお問い合わせフォームから送信されました。
    `;

    return this.sendEmail({
      to: data.adminEmail,
      subject: `【お問い合わせ】${data.subject}`,
      text: emailText,
      html: emailHtml,
    });
  }

  async sendCampingSpotSubmission(data: {
    name: string;
    prefecture: string;
    address?: string;
    type: string;
    submitterName?: string;
    submitterEmail?: string;
    adminEmail: string;
    submissionId: string;
  }): Promise<ResendResponse> {
    const typeLabels: Record<string, string> = {
      roadside_station: '道の駅・◯◯の駅',
      sa_pa: 'SA/PA',
      rv_park: 'RVパーク',
      convenience_store: 'コンビニ',
      parking_lot: '駐車場',
      other: 'その他',
    };

    const emailHtml = `
      <h2>新しい車中泊スポット投稿</h2>
      <p><strong>スポット名:</strong> ${escapeHtml(data.name)}</p>
      <p><strong>都道府県:</strong> ${escapeHtml(data.prefecture)}</p>
      <p><strong>住所:</strong> ${escapeHtml(data.address || '未入力')}</p>
      <p><strong>スポットタイプ:</strong> ${escapeHtml(
        typeLabels[data.type] || data.type,
      )}</p>
      ${
        data.submitterName
          ? `<p><strong>投稿者名:</strong> ${escapeHtml(data.submitterName)}</p>`
          : ''
      }
      ${
        data.submitterEmail
          ? `<p><strong>投稿者メール:</strong> ${escapeHtml(data.submitterEmail)}</p>`
          : ''
      }
      <p><strong>投稿ID:</strong> ${escapeHtml(data.submissionId)}</p>
      <hr>
      <p><small>このメールは車旅のしおりの車中泊スポット投稿フォームから送信されました。</small></p>
    `;

    const emailText = `
新しい車中泊スポット投稿

スポット名: ${data.name}
都道府県: ${data.prefecture}
住所: ${data.address || '未入力'}
スポットタイプ: ${typeLabels[data.type] || data.type}
${data.submitterName ? `投稿者名: ${data.submitterName}` : ''}
${data.submitterEmail ? `投稿者メール: ${data.submitterEmail}` : ''}
投稿ID: ${data.submissionId}

---
このメールは車旅のしおりの車中泊スポット投稿フォームから送信されました。
    `;

    return this.sendEmail({
      to: data.adminEmail,
      subject: `【車中泊スポット投稿】${data.name}`,
      text: emailText,
      html: emailHtml,
    });
  }

  async sendUserRegistrationNotification(data: {
    userId: string;
    userEmail: string;
    userName: string;
    createdAt?: string;
    adminEmail: string;
    userStats?: {
      total: number;
      activeUsers: number;
      newUsersToday: number;
      newUsersThisWeek: number;
      newUsersThisMonth: number;
    } | null;
  }): Promise<ResendResponse> {
    const userStatsHtml = data.userStats
      ? `
      <h3>📊 ユーザー統計</h3>
      <ul>
        <li><strong>総ユーザー数:</strong> ${data.userStats.total.toLocaleString()}人</li>
        <li><strong>今日の新規登録:</strong> ${
          data.userStats.newUsersToday
        }人</li>
        <li><strong>今週の新規登録:</strong> ${
          data.userStats.newUsersThisWeek
        }人</li>
        <li><strong>今月の新規登録:</strong> ${
          data.userStats.newUsersThisMonth
        }人</li>
      </ul>
    `
      : '';

    const emailHtml = `
      <h2>新しいユーザー登録</h2>
      <p><strong>ユーザーID:</strong> ${escapeHtml(data.userId)}</p>
      <p><strong>ユーザー名:</strong> ${escapeHtml(data.userName)}</p>
      <p><strong>メールアドレス:</strong> ${escapeHtml(data.userEmail)}</p>
      ${
        data.createdAt
          ? `<p><strong>登録日時:</strong> ${new Date(
              data.createdAt,
            ).toLocaleString('ja-JP')}</p>`
          : ''
      }
      ${userStatsHtml}
      <hr>
      <p><small>このメールは車旅のしおりの新規ユーザー登録時に自動送信されました。</small></p>
    `;

    const userStatsText = data.userStats
      ? `
📊 ユーザー統計
- 総ユーザー数: ${data.userStats.total.toLocaleString()}人
- 今日の新規登録: ${data.userStats.newUsersToday}人
- 今週の新規登録: ${data.userStats.newUsersThisWeek}人
- 今月の新規登録: ${data.userStats.newUsersThisMonth}人
`
      : '';

    const emailText = `
新しいユーザー登録

ユーザーID: ${data.userId}
ユーザー名: ${data.userName}
メールアドレス: ${data.userEmail}
${
  data.createdAt
    ? `登録日時: ${new Date(data.createdAt).toLocaleString('ja-JP')}`
    : ''
}
${userStatsText}
---
このメールは車旅のしおりの新規ユーザー登録時に自動送信されました。
    `;

    return this.sendEmail({
      to: data.adminEmail,
      subject: `【新規ユーザー登録】${data.userName}`,
      text: emailText,
      html: emailHtml,
    });
  }

  async sendAccountDeletionNotification(data: {
    userId: string;
    userEmail: string;
    userName: string;
    adminEmail: string;
    deletedItineraryCount: number;
  }): Promise<ResendResponse> {
    const deletedAt = new Date().toLocaleString('ja-JP');

    const emailHtml = `
      <h2>ユーザー退会</h2>
      <p><strong>ユーザーID:</strong> ${escapeHtml(data.userId)}</p>
      <p><strong>ユーザー名:</strong> ${escapeHtml(data.userName)}</p>
      <p><strong>メールアドレス:</strong> ${escapeHtml(data.userEmail)}</p>
      <p><strong>削除した旅程数:</strong> ${data.deletedItineraryCount}件</p>
      <p><strong>退会日時:</strong> ${deletedAt}</p>
      <hr>
      <p><small>このメールは車旅のしおりのユーザー退会時に自動送信されました。</small></p>
    `;

    const emailText = `
ユーザー退会

ユーザーID: ${data.userId}
ユーザー名: ${data.userName}
メールアドレス: ${data.userEmail}
削除した旅程数: ${data.deletedItineraryCount}件
退会日時: ${deletedAt}

---
このメールは車旅のしおりのユーザー退会時に自動送信されました。
    `;

    return this.sendEmail({
      to: data.adminEmail,
      subject: `【ユーザー退会】${data.userName}`,
      text: emailText,
      html: emailHtml,
    });
  }

  // 現地報告の通報を管理者へ知らせる。
  // 自動非表示の閾値は設けず、このメールを契機に人力で判断する。
  // 投稿者の識別子(Auth0 sub)はメールに含めない(ADR-0011)。
  // 必要になったら reportId からDBを引ける。
  async sendFieldReportFlag(data: {
    adminEmail: string;
    spotId: string;
    spotName: string;
    reportId: string;
    visitedYearMonth: string;
    body: string;
    flagCount: number;
    reason?: string;
  }): Promise<ResendResponse> {
    const spotUrl = `${getPrimaryAppBaseUrl()}/shachu-haku/${data.spotId}`;

    const emailHtml = `
      <h2>現地報告が通報されました</h2>
      <p><strong>スポット:</strong> ${escapeHtml(data.spotName)}</p>
      <p><strong>訪問年月:</strong> ${escapeHtml(data.visitedYearMonth)}</p>
      <p><strong>通報件数:</strong> ${data.flagCount}件</p>
      <p><strong>通報理由:</strong> ${escapeHtml(data.reason || '(未入力)')}</p>
      <p><strong>報告本文:</strong></p>
      <blockquote>${escapeHtml(data.body)}</blockquote>
      <p><strong>報告ID:</strong> ${escapeHtml(data.reportId)}</p>
      <p><a href="${escapeHtml(spotUrl)}">スポット詳細ページを開く</a>（管理者としてログイン中なら非表示操作ができます）</p>
      <hr>
      <p><small>このメールは車旅のしおりの現地報告通報機能から自動送信されました。</small></p>
    `;

    const emailText = `
現地報告が通報されました

スポット: ${data.spotName}
訪問年月: ${data.visitedYearMonth}
通報件数: ${data.flagCount}件
通報理由: ${data.reason || '(未入力)'}

報告本文:
${data.body}

報告ID: ${data.reportId}
スポット詳細: ${spotUrl}

---
このメールは車旅のしおりの現地報告通報機能から自動送信されました。
    `;

    return this.sendEmail({
      to: data.adminEmail,
      subject: `【現地報告の通報】${data.spotName}`,
      text: emailText,
      html: emailHtml,
    });
  }

  // 新しい現地報告を管理者へ知らせる（全件）。掲載データとの食い違いの判定はせず、
  // 回答そのものが食い違いを示すもの（禁止表示あり・料金が違った）だけ件名に出す。
  // 投稿者の識別子(Auth0 sub)はメールに含めない(ADR-0011)。
  async sendFieldReportCreated(data: {
    adminEmail: string;
    spotId: string;
    spotName: string;
    reportId: string;
    visitedYearMonth: string;
    answers: FieldReportAnswers;
    body: string;
  }): Promise<ResendResponse> {
    const spotUrl = `${getPrimaryAppBaseUrl()}/shachu-haku/${data.spotId}`;
    const answerLines = formatAnswers(data.answers);
    const tags = [
      data.answers.overnight === 'prohibited' && '禁止表示あり',
      data.answers.price === 'different' && '料金が違う',
    ].filter(Boolean);
    const subjectTag = tags.length > 0 ? `・${tags.join('・')}` : '';
    const body = data.body || '(なし)';
    const answersText = answerLines.length > 0 ? answerLines.join(' / ') : '(なし)';

    const emailHtml = `
      <h2>現地報告が投稿されました</h2>
      <p><strong>スポット:</strong> ${escapeHtml(data.spotName)}</p>
      <p><strong>訪問年月:</strong> ${escapeHtml(data.visitedYearMonth)}</p>
      <p><strong>回答:</strong> ${escapeHtml(answersText)}</p>
      <p><strong>ひとこと:</strong></p>
      <blockquote>${escapeHtml(body)}</blockquote>
      <p><strong>報告ID:</strong> ${escapeHtml(data.reportId)}</p>
      <p><a href="${escapeHtml(spotUrl)}">スポット詳細ページを開く</a></p>
      <hr>
      <p><small>このメールは車旅のしおりの現地報告機能から自動送信されました。</small></p>
    `;

    const emailText = `
現地報告が投稿されました

スポット: ${data.spotName}
訪問年月: ${data.visitedYearMonth}
回答: ${answersText}

ひとこと:
${body}

報告ID: ${data.reportId}
スポット詳細: ${spotUrl}

---
このメールは車旅のしおりの現地報告機能から自動送信されました。
    `;

    return this.sendEmail({
      to: data.adminEmail,
      subject: `【現地報告${subjectTag}】${data.spotName}`,
      text: emailText,
      html: emailHtml,
    });
  }
}

const resend = new ResendClient(
  process.env.RESEND_API_KEY || '',
  process.env.RESEND_FROM_EMAIL || '',
  process.env.RESEND_FROM_NAME || '車旅のしおり',
);

export default resend;
