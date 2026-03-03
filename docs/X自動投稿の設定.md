# X 自動投稿の設定（毎日1投稿を完全自動にする）

君がやるのは **キー取得** と **cron の1回設定** だけ。あとは毎日自動で投稿される。

---

## 1. X Developer でキーを取る（1回だけ）

1. https://developer.x.com にログイン（普段使ってるXアカウントでOK）。
2. **Developer Portal** に入り、**Projects & Apps** → **Overview**。
3. 既存の Project がなければ **Create Project**。  
   - Project name は何でもOK（例：`x-post-bot`）。  
   - **Use case** で「Making a bot」など選ぶ。  
   - **User authentication** で **Read and write** を選ぶ。
4. 作った App の **Keys and tokens** を開く。
5. 次の4つをコピーする（**Access Token と Secret は「Generate」してから表示されるので必ずコピー**）：
   - **API Key**（Consumer Key）
   - **API Key Secret**（Consumer Secret）
   - **Access Token**
   - **Access Token Secret**
6. **従量課金**：X は無料枠だけだと投稿で 402 になることがある。  
   - **Billing** から **$5 をチャージ**（約750円）。  
   - 投稿は 1件約 $0.01 なので、1日1投稿なら月数十円レベル。$5 で長く使える。

---

## 2. .env に貼る（1回だけ）

このプロジェクトの `.env` に、次の5行を追加（値はさっきコピーしたもの）。

```
X_API_KEY=ここにAPI Key
X_API_SECRET=ここにAPI Key Secret
X_ACCESS_TOKEN=ここにAccess Token
X_ACCESS_TOKEN_SECRET=ここにAccess Token Secret
X_CRON_SECRET=好きなランダムな文字列
```

`X_CRON_SECRET` は **外部のcronがこのAPIを叩くときの合言葉**。推測されにくい英数字を入れる（例：`abc123xyz789secret`）。

---

## 3. 毎日「今日の1本」を投稿するAPIを叩く（cron）

サーバーには **`POST /api/post-today-to-x`** というAPIを用意してある。

- **ヘッダ**で合言葉を送る：`x-cron-secret: （.env の X_CRON_SECRET の値）`
- これを **毎日1回、決まった時刻に** 叩けば、その日の投稿文が1本だけ X に投稿される。

### 無料でcronを動かす例：cron-job.org

1. https://cron-job.org に無料登録。
2. **Create cronjob**。
   - **URL**：`https://あなたの販売サイト.onrender.com/api/post-today-to-x`  
     （Render でデプロイしたURL + `/api/post-today-to-x`）
   - **Schedule**：毎日、投稿したい時刻（例：9:00 JST）。
   - **Request**：Method を **POST** に。
   - **Headers**：  
     `x-cron-secret` = （.env で入れた X_CRON_SECRET の値）
3. 保存。

これで **毎日その時刻に1本だけ自動投稿** される。  
投稿文は `data/x-daily-posts.json` に入っていて、日付（1〜31日）に対応した文が選ばれる。

---

## 4. ローカルで試す

サーバーを起動した状態で、ターミナルから：

```bash
curl -X POST http://localhost:3000/api/post-today-to-x \
  -H "x-cron-secret: あなたのX_CRON_SECRETの値"
```

`{"ok":true,"tweetId":"...","dayIndex":...}` と返れば成功。X のタイムラインに1本投稿されているはず。

---

## まとめ

| やること | 回数 |
|----------|------|
| X Developer でアプリ作成・4つのキー取得・$5チャージ | 1回 |
| .env に X_* と X_CRON_SECRET を書く | 1回 |
| cron-job.org で「毎日○時に POST /api/post-today-to-x」を設定 | 1回 |

以降は **毎日の投稿は全部自動**。君は何も押さなくてよい。
