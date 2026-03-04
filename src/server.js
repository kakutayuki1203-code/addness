const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const dotenv = require('dotenv');
const Stripe = require('stripe');
const nodemailer = require('nodemailer');
const { TwitterApi } = require('twitter-api-v2');

// どこから起動してもプロジェクト直下の .env を読む
const envPath = path.join(__dirname, '..', '.env');
const loaded = dotenv.config({ path: envPath });

const app = express();
const port = process.env.PORT || 3000;

function trimEnv(val) {
  if (typeof val !== 'string') return '';
  return val.replace(/^["'\s]+|["'\s]+$/g, '').trim();
}
const stripeSecretKey = trimEnv(process.env.STRIPE_SECRET_KEY);
const stripe = stripeSecretKey && stripeSecretKey.startsWith('sk_') ? new Stripe(stripeSecretKey) : null;

function getPublicBaseUrl(req) {
  const envUrl = trimEnv(process.env.PUBLIC_URL);
  if (envUrl) return envUrl.replace(/\/+$/, '');

  const protoRaw = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
  const proto = protoRaw.split(',')[0].trim();

  const hostRaw = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const host = hostRaw.split(',')[0].trim();

  if (host) return `${proto}://${host}`;
  return `http://localhost:${port}`;
}

const productFilePath =
  process.env.PRODUCT_FILE_PATH || path.join(__dirname, '..', 'private', 'product.zip');
const statsFilePath = path.join(__dirname, '..', 'private', 'sales-stats.json');
const xPostsPath = path.join(__dirname, '..', 'data', 'x-daily-posts.json');

app.use(cors());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.json());

// Simple health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// 設定チェック（フロント用・秘密は返さない）
// Render 等では .env がなくても process.env で渡るので、Stripe が設定されていれば OK とする
app.get('/api/check-config', (req, res) => {
  const priceId = trimEnv(process.env.PRODUCT_PRICE_ID);
  const configured = !!(stripe && priceId && priceId.startsWith('price_'));
  res.json({
    stripeConfigured: !!stripe,
    priceConfigured: !!(priceId && priceId.startsWith('price_')),
    envLoaded: !loaded.error || configured,
  });
});

app.get('/api/stats', (req, res) => {
  const stats = readStats();
  res.json(stats);
});

// X 自動投稿（cron で毎日叩く。X_CRON_SECRET が一致するときだけ実行）
app.post('/api/post-today-to-x', async (req, res) => {
  const cronSecret = trimEnv(process.env.X_CRON_SECRET);
  const incomingSecret = req.headers['x-cron-secret'] || req.body?.secret || '';
  if (cronSecret && incomingSecret !== cronSecret) {
    return res.status(403).json({ error: 'Invalid secret' });
  }

  const appKey = trimEnv(process.env.X_API_KEY);
  const appSecret = trimEnv(process.env.X_API_SECRET);
  const accessToken = trimEnv(process.env.X_ACCESS_TOKEN);
  const accessSecret = trimEnv(process.env.X_ACCESS_TOKEN_SECRET);

  if (!appKey || !appSecret || !accessToken || !accessSecret) {
    return res.status(503).json({ error: 'X API not configured. Set X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_TOKEN_SECRET in .env' });
  }

  let posts;
  try {
    const raw = fs.readFileSync(xPostsPath, 'utf8');
    posts = JSON.parse(raw);
  } catch (err) {
    console.error('x-daily-posts.json read error:', err);
    return res.status(500).json({ error: 'Failed to load posts' });
  }

  const dayOfMonth = new Date().getDate();
  const index = Math.min(dayOfMonth - 1, posts.length - 1);
  const text = posts[index] || posts[0];

  try {
    const client = new TwitterApi({
      appKey,
      appSecret,
      accessToken,
      accessSecret,
    });
    const result = await client.v2.tweet(text);
    console.log('X post ok:', result.data?.id);
    res.json({ ok: true, tweetId: result.data?.id, dayIndex: index });
  } catch (err) {
    console.error('X post error:', err);
    res.status(500).json({ error: err.message || 'Failed to post to X' });
  }
});

// Create a checkout session for the digital product
app.post('/api/checkout-session', async (req, res) => {
  try {
    if (!stripe) {
      return res.status(500).json({ error: 'Stripe is not configured on server.' });
    }

    const publicUrl = getPublicBaseUrl(req);
    const priceId = trimEnv(process.env.PRODUCT_PRICE_ID);
    if (!priceId || !priceId.startsWith('price_')) {
      return res.status(500).json({ error: 'PRODUCT_PRICE_ID is not set or invalid in .env' });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${publicUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${publicUrl}/cancel.html`,
      metadata: {
        // You could pass extra info here if needed
      },
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error('Error creating checkout session', err);
    const msg = err.raw && err.raw.message ? err.raw.message : err.message;
    console.error('Stripe error:', msg);
    res.status(500).json({ error: msg || 'Failed to create checkout session.' });
  }
});

app.post('/api/send-download', async (req, res) => {
  try {
    if (!stripe) {
      return res.status(500).json({ error: 'Stripe is not configured on server.' });
    }

    const publicUrl = getPublicBaseUrl(req);
    const sessionId = String(req.body.sessionId || '');
    if (!sessionId) {
      return res.status(400).json({ error: 'Missing sessionId' });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const email =
      (session.customer_details && session.customer_details.email) ||
      (session.customer && String(session.customer));

    if (!email) {
      return res.status(400).json({ error: 'Customer email not found on session.' });
    }

    const token = createDownloadToken({
      email,
      sessionId,
      ttlSeconds: Number(process.env.DOWNLOAD_TOKEN_TTL_SECONDS || 60 * 60 * 24 * 7),
    });

    recordSale(session.id, session);
    const sent = await sendDownloadEmail(email, token, publicUrl);
    const downloadUrl = `${publicUrl}/download?t=${encodeURIComponent(token)}`;
    res.json({ ok: true, downloadUrl: sent ? undefined : downloadUrl });
  } catch (err) {
    console.error('send-download error:', err);
    res.status(500).json({ error: 'Failed to send download email.' });
  }
});

app.get('/download', (req, res) => {
  try {
    const token = String(req.query.t || '');
    if (!token) return res.status(400).send('Missing token');

    const payload = verifyDownloadToken(token);
    if (!payload) return res.status(403).send('Invalid or expired token');

    if (!fs.existsSync(productFilePath)) {
      return res.status(404).send('Product file not found on server');
    }

    res.download(productFilePath, path.basename(productFilePath));
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).send('Download failed');
  }
});

function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecodeToBuffer(s) {
  const padLen = (4 - (s.length % 4)) % 4;
  const padded = s + '='.repeat(padLen);
  const b64 = padded.replaceAll('-', '+').replaceAll('_', '/');
  return Buffer.from(b64, 'base64');
}

function createDownloadToken({ email, sessionId, ttlSeconds }) {
  const secret = process.env.DOWNLOAD_TOKEN_SECRET;
  if (!secret) throw new Error('DOWNLOAD_TOKEN_SECRET is not set');

  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payloadObj = { email, sessionId, exp };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const sig = crypto.createHmac('sha256', secret).update(payload).digest();
  return `${payload}.${base64UrlEncode(sig)}`;
}

function verifyDownloadToken(token) {
  const secret = process.env.DOWNLOAD_TOKEN_SECRET;
  if (!secret) return null;

  const [payload, sig] = String(token).split('.');
  if (!payload || !sig) return null;

  const expected = crypto.createHmac('sha256', secret).update(payload).digest();
  const got = base64UrlDecodeToBuffer(sig);
  if (got.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(got, expected)) return null;

  let obj;
  try {
    obj = JSON.parse(base64UrlDecodeToBuffer(payload).toString('utf8'));
  } catch {
    return null;
  }

  if (!obj || typeof obj.exp !== 'number') return null;
  if (Math.floor(Date.now() / 1000) > obj.exp) return null;

  return obj;
}

function readStats() {
  try {
    if (!fs.existsSync(statsFilePath)) {
      return { totalSales: 0, totalAmount: 0, lastSaleAt: null, sales: [] };
    }
    const raw = fs.readFileSync(statsFilePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to read stats file:', err);
    return { totalSales: 0, totalAmount: 0, lastSaleAt: null, sales: [] };
  }
}

function writeStats(stats) {
  try {
    fs.writeFileSync(statsFilePath, JSON.stringify(stats, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write stats file:', err);
  }
}

function recordSale(eventId, session) {
  try {
    const stats = readStats();
    const already = (stats.sales || []).some((s) => s.eventId === eventId);
    if (already) return;

    const amountTotal = session.amount_total || 0;
    const currency = session.currency || 'jpy';

    const sale = {
      eventId,
      sessionId: session.id,
      email:
        (session.customer_details && session.customer_details.email) ||
        (session.customer && String(session.customer)),
      amount: amountTotal,
      currency,
      createdAt: new Date().toISOString(),
    };

    stats.sales = stats.sales || [];
    stats.sales.push(sale);
    stats.totalSales = (stats.totalSales || 0) + 1;
    stats.totalAmount = (stats.totalAmount || 0) + amountTotal;
    stats.lastSaleAt = sale.createdAt;

    writeStats(stats);
  } catch (err) {
    console.error('Failed to record sale:', err);
  }
}

async function sendDownloadEmail(toEmail, token, publicUrl) {
  const host = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.FROM_EMAIL || user;

  if (!host || !user || !pass) {
    console.warn('SMTP not fully configured; skipping email sending.');
    return false;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user,
      pass,
    },
  });

  const baseUrl =
    typeof publicUrl === 'string' && publicUrl.trim()
      ? publicUrl.replace(/\/+$/, '')
      : trimEnv(process.env.PUBLIC_URL) || `http://localhost:${port}`;

  const downloadUrl = `${baseUrl}/download?t=${encodeURIComponent(token)}`;

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: 'ご購入ありがとうございます（ダウンロードリンク）',
    text: `ご購入ありがとうございます。\n\n以下のURLから商品をダウンロードできます：\n${downloadUrl}\n\nこのメールに心当たりがない場合は破棄してください。`,
  });
  return true;
}

app.listen(port, () => {
  const url = `http://localhost:${port}`;
  console.log('');
  console.log('Server running on port', port);
  console.log('>>> ブラウザで開く:', url);
  console.log('');
  console.log('.env:', envPath);
  if (!stripe) {
    console.error('WARNING: Stripe is NOT configured. Check STRIPE_SECRET_KEY in .env');
  } else {
    console.log('Stripe: OK');
  }
  const priceId = trimEnv(process.env.PRODUCT_PRICE_ID);
  if (!priceId || !priceId.startsWith('price_')) {
    console.error('WARNING: PRODUCT_PRICE_ID is missing or invalid in .env');
  } else {
    console.log('PRODUCT_PRICE_ID: OK');
  }
  console.log('');
});

