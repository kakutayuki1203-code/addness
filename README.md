## 自動デジタル商品販売ミニシステム

このフォルダには、**一度セットアップすれば、ほぼ放置でデジタル商品を自動販売できる最小限のシステム**を用意してあります。

---

### まずここから（毎回の起動）

1. **ターミナルでこのフォルダに移動して起動**
   ```bash
   cd "/path/to/このプロジェクトのフォルダ"
   npm run dev
   ```
   （`/path/to/このプロジェクトのフォルダ` は、このプロジェクトを置いたフォルダの実際のパスに書き換えてください）
2. ターミナルに **「>>> ブラウザで開く: http://localhost:3000」** と出るので、そのURLをブラウザで開く。
3. 「今すぐ購入する」でStripeの決済画面まで進めればOK。

**接続できないとき**  
- 必ずこのプロジェクトのフォルダで `npm run dev` する。  
- 「このサイトにアクセスできません」→ サーバーが止まっている。もう一度 `npm run dev` する。  
- 設定を確認したいときは `npm run verify` を実行する。

### 構成

- `src/server.js`  
  - `/api/checkout-session` で Stripe Checkout 作成 → 決済画面へリダイレクト
  - 決済完了後、成功ページから `/api/send-download` が呼ばれ、ダウンロード用リンク発行＋メール送信（SMTP設定時）or 画面にDLリンク表示
  - 売上は `private/sales-stats.json` に記録。`/api/stats` で確認可能
- `public/index.html` : 販売LP（副業向けスターターキット・¥2,980）
- `public/success.html` / `cancel.html` : 決済後の遷移。成功時は自動でDL開始（メール未設定時）

### ざっくり動き

1. 購入ボタン → Stripe Checkout へ
2. 決済完了 → 成功ページ（`success.html?session_id=...`）
3. 成功ページが `/api/send-download` を呼ぶ → ダウンロードリンク発行・売上記録・メール送信（設定時）or 画面にDLボタン表示
4. 購入者はリンクから商品zipをDL。以降は放置で同じ流れが回る

### 使い方（最低限）

1. 依存関係インストール

```bash
npm install
```

2. `.env` を作成（`.env.example` をコピーして中身を自分用に変更）

3. サーバー起動

```bash
npm run dev
```

4. ブラウザで `http://localhost:3000` を開く

あとは、Stripe 側の設定と Webhook URL 設定、SMTP 情報の設定、商品ファイル（`private/product.zip` など）を置けば、**「あなたが寝ていても勝手に売れて勝手にメールが飛ぶ」状態**になります。

### 重要（セキュリティ改善）

この版では、商品を `public/` 配下に置いて直リンク配布せず、**署名付きの期限トークン**で `/download?t=...` から配布します。

- `.env` に `DOWNLOAD_TOKEN_SECRET` を必ず設定（ランダムな長い文字列）
- 商品ファイルは `private/product.zip` に置くか、`PRODUCT_FILE_PATH` で絶対パス指定

---

### 本番で稼ぐまでのチェックリスト

1. **Stripe 本番モード**  
   - ダッシュボードで「本番環境に切り替え」→ 本人・事業者確認  
   - 本番用の `sk_live_...` と `price_...`（1回払い）を取得し、`.env` を差し替え

2. **SMTP（任意）**  
   - メールでDLリンクを送りたい場合、`.env` の `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` を設定  
   - 未設定でも成功ページにDLボタンが出るので販売は可能

3. **公開**  
   - サーバーを常時動かす（VPS・Railway・Render 等）か、静的LP＋決済だけStripeのリンクで誘導  
   - 公開URLを `.env` の `PUBLIC_URL` に設定

4. **集客**  
   - `copy/sns-posts.txt` にX用の投稿例あり。プロフィールに販売URLを貼る

5. **値上げの目安**  
   - 売上は `http://localhost:3000/api/stats` で確認。`totalSales` が 20 超えたら ¥4,980、50 超えたら ¥7,980 に上げる候補（Stripeで新価格を作成し `.env` の `PRODUCT_PRICE_ID` を差し替え）

