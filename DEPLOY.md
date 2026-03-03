# 販売開始する（3ステップでやる）

いまは「自分のパソコンの中」でしか動いてないから、よその人は買えない。  
**3つのことだけやると、誰でも買えるURLができる。**

---

## やることのイメージ

1. **このフォルダを GitHub に置く**（ネット上の倉庫に預ける）
2. **Render で「この倉庫を動かす」を押す**（無料のサーバーで動かす）
3. **出てきたURLを人に教える**（そのURLが販売ページになる）

---

## ステップ1：GitHub に置く

1. ブラウザで **https://github.com** を開く。
2. ログインして、右上の **＋** → **New repository** を押す。
3. **Repository name** に好きな名前を入れる（例：`adonesu`）。**Create repository** を押す。
4. 出た画面に「…or push an existing repository from the command line」って書いてあるので、その下の **3行** をコピーする（例：`git remote add origin ...` から `git push -u origin main` まで）。
5. パソコンで **ターミナル** を開く。
6. 次の **4つ** を、1行ずつ打って Enter する（コピペでOK）。

```
cd "/path/to/このプロジェクトのフォルダ"
git init
git add .
git commit -m "販売ページ"
```
（`/path/to/このプロジェクトのフォルダ` を、このプロジェクトを置いたフォルダの実際のパスに書き換える）

7. 次に、さっき GitHub でコピーした **3行** を、そのままターミナルに貼り付けて Enter する。  
   ※「あなたのユーザー名」と「リポジトリ名」は、さっき作ったリポジトリのURLに合わせて書き換える。

ここまでで「このプロジェクトの中身が GitHub に上がった」状態になる。

---

## ステップ2：Render で動かす（販売URLを作る）

1. ブラウザで **https://render.com** を開く。
2. **Get Started for Free** を押す。**GitHub でサインアップ** を選んで、GitHub とつなぐ。
3. ログインしたら **Dashboard** が出る。**New +** を押して **Web Service** を選ぶ。
4. **Connect a repository** のところで、さっき GitHub に上げた **リポジトリ名** を選んで **Connect**。
5. 下にスクロールして、**Environment Variables** の **Add Environment Variable** を押す。次の **5つ** を、1つずつ「Key」と「Value」に入れて追加する。Value は、**このプロジェクトのフォルダ**にある **.env** を開いて、同じ名前の行の「=の右側」をコピペする。

   - Key: `STRIPE_SECRET_KEY`　Value: （.env の STRIPE_SECRET_KEY の右側）
   - Key: `PRODUCT_PRICE_ID`　Value: （.env の PRODUCT_PRICE_ID の右側）
   - Key: `DOWNLOAD_TOKEN_SECRET`　Value: （.env の DOWNLOAD_TOKEN_SECRET の右側）
   - Key: `PUBLIC_URL`　Value: いったん **空のまま** でOK（あとで入れる）
   - Key: `PORT`　Value: `3000`

6. 一番下の **Create Web Service** を押す。
7. しばらく待つ（2〜3分）。**Logs** に「Server running」とか出たらOK。
8. 画面の上の方に **Your service is live at https://〇〇〇.onrender.com** みたいなURLが出る。それをコピーする。
9. 左の **Environment** を押して、**PUBLIC_URL** の **Value** に、さっきコピーしたURL（https://〇〇〇.onrender.com）を貼り付けて **Save Changes**。
10. もう一度 **Manual Deploy** → **Deploy latest commit** を押して、1回だけ再デプロイする。

これで **https://〇〇〇.onrender.com** が「販売ページのURL」になる。誰でもこのURLを開けば買える。

---

## ステップ3：人にURLを教える

- 出てきた **https://〇〇〇.onrender.com** を、X（Twitter）のプロフィールや投稿に貼る。
- `copy/sns-posts.txt` にある投稿例の「[販売URL]」を、このURLに書き換えて使ってもOK。

---

## まとめ

| ステップ | やること |
|----------|----------|
| 1 | GitHub にリポジトリを作って、このプロジェクトの中身を push する |
| 2 | Render で「Web Service」を作って、.env の内容を貼り、デプロイする。出たURLを PUBLIC_URL に入れて、もう一度デプロイ |
| 3 | そのURLを人に教える |

**本当のお金で売りたいとき**  
Stripe の画面で「本番環境に切り替え」をして、本番用のキーを取る。そのキーを Render の Environment に貼り直して、もう一度デプロイすれば、本当の請求になる。
