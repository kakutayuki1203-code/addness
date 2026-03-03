/**
 * .env の PRODUCT_PRICE_ID から商品を特定し、
 * 同じ商品に「1回払い」の価格を追加する。
 * 実行後、表示された price_xxx を .env の PRODUCT_PRICE_ID に貼り付けてください。
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const Stripe = require('stripe');

const key = process.env.STRIPE_SECRET_KEY;
const currentPriceId = process.env.PRODUCT_PRICE_ID;

if (!key) {
  console.error('ERR: .env に STRIPE_SECRET_KEY がありません');
  process.exit(1);
}
if (!currentPriceId || !currentPriceId.startsWith('price_')) {
  console.error('ERR: .env に PRODUCT_PRICE_ID（price_ で始まる値）を設定してください');
  process.exit(1);
}

const stripe = new Stripe(key);

async function main() {
  // いまの価格情報を取得して商品IDを取得
  const price = await stripe.prices.retrieve(currentPriceId);
  const productId = typeof price.product === 'string' ? price.product : price.product.id;

  // 1回払いの価格を追加（2980円・税込想定）
  const newPrice = await stripe.prices.create({
    product: productId,
    currency: 'jpy',
    unit_amount: 2980,
  });

  console.log('');
  console.log('1回払いの価格を追加しました。');
  console.log('新しい価格ID:', newPrice.id);
  console.log('金額: ¥2,980（1回限り）');
  console.log('');
  console.log('次の操作:');
  console.log('  .env を開いて、PRODUCT_PRICE_ID を次の値に書き換えて保存してください。');
  console.log('');
  console.log('  PRODUCT_PRICE_ID=' + newPrice.id);
  console.log('');
}

main().catch((err) => {
  console.error('エラー:', err.message);
  if (err.raw && err.raw.message) console.error('Stripe:', err.raw.message);
  process.exit(1);
});
