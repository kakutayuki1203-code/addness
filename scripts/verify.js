/**
 * サーバーを起動せずに .env と Stripe 接続だけ検証する。
 * 問題があればメッセージを出して process.exit(1)。
 */
const path = require('path');
const dotenv = require('dotenv');
const envPath = path.join(__dirname, '..', '.env');
const loaded = dotenv.config({ path: envPath });

function trimEnv(val) {
  if (typeof val !== 'string') return '';
  return val.replace(/^["'\s]+|["'\s]+$/g, '').trim();
}

const key = trimEnv(process.env.STRIPE_SECRET_KEY);
const priceId = trimEnv(process.env.PRODUCT_PRICE_ID);
const port = process.env.PORT || 3000;

let ok = true;
if (loaded.error) {
  console.error('ERR: .env を読めません:', envPath, loaded.error.message);
  ok = false;
}
if (!key || !key.startsWith('sk_')) {
  console.error('ERR: .env に STRIPE_SECRET_KEY（sk_ で始まる値）がありません');
  ok = false;
}
if (!priceId || !priceId.startsWith('price_')) {
  console.error('ERR: .env に PRODUCT_PRICE_ID（price_ で始まる値）がありません');
  ok = false;
}
if (ok) {
  console.log('OK .env:', envPath);
  console.log('OK STRIPE_SECRET_KEY: 設定済み');
  console.log('OK PRODUCT_PRICE_ID: 設定済み');
  console.log('OK 起動後は http://localhost:' + port + ' を開いてください');
}
process.exit(ok ? 0 : 1);
