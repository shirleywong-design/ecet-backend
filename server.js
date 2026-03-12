// 简易 ECET 后端：登录 + 消息存储 + Anthropic 代理（内存版，无需数据库）
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
app.use(cors());
app.use(express.json());

// demo：用内存保存 OTP / 用户 / 消息（重启服务会清空，正式环境建议接数据库）
const otpStore = new Map();    // phone -> { code, expiresAt }
const userStore = new Map();   // phone -> userObj
const messages = [];           // 简单数组保存所有消息
let nextUserId = 1;

function generateOtp() {
  return '123456'; // 开发阶段固定，接真短信前方便测试
  // 真正环境可以用：return String(Math.floor(100000 + Math.random()*900000));
}

// 简单的“token = phone”示例（正式版建议用 JWT 或随机 token）
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return res.status(401).json({ error: 'NO_TOKEN' });
  req.phone = token;
  next();
}

async function getOrCreateUserByPhone(phone) {
  if (userStore.has(phone)) {
    const u = userStore.get(phone);
    u.last_login_at = new Date().toISOString();
    return u;
  }
  const user = {
    id: nextUserId++,
    phone,
    role: 'user',
    created_at: new Date().toISOString(),
    last_login_at: new Date().toISOString()
  };
  userStore.set(phone, user);
  return user;
}

// 1) 请求 OTP
app.post('/auth/request-otp', async (req, res) => {
  const { phone } = req.body || {};
  if (!phone) return res.status(400).json({ error: 'PHONE_REQUIRED' });

  const code = generateOtp();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 分钟有效
  otpStore.set(phone, { code, expiresAt });

  // TODO: 在这里接入真实短信服务（Twilio、阿里云短信等）
  console.log('[OTP] send to', phone, 'code =', code);

  res.json({ success: true });
});

// 2) 验证 OTP
app.post('/auth/verify-otp', async (req, res) => {
  const { phone, otp } = req.body || {};
  if (!phone || !otp) return res.status(400).json({ error: 'INVALID_INPUT' });

  const record = otpStore.get(phone);
  if (!record) return res.status(400).json({ error: 'NO_OTP' });
  if (Date.now() > record.expiresAt) {
    otpStore.delete(phone);
    return res.status(400).json({ error: 'OTP_EXPIRED' });
  }
  if (otp !== record.code) return res.status(400).json({ error: 'WRONG_OTP' });

  otpStore.delete(phone);

  try {
    const user = await getOrCreateUserByPhone(phone);
    const token = phone; // 简化：直接用手机号作为 token
    res.json({
      token,
      user: { id: user.id, phone: user.phone, role: user.role }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'SERVER_ERROR' });
  }
});

// 3) 消息入口：存库 + 调 Anthropic
app.post('/api/messages', authMiddleware, async (req, res) => {
  const { type, content, meta } = req.body || {};
  if (!content || !type) return res.status(400).json({ error: 'INVALID_INPUT' });

  try {
    const user = await getOrCreateUserByPhone(req.phone);

    // 存用户消息
    messages.push({
      id: messages.length + 1,
      user_id: user.id,
      type,
      from_role: 'user',
      content,
      meta: meta || {},
      created_at: new Date().toISOString()
    });

    // 拼接 system 提示，优先使用你 HTML 里相同的 CHAT_SYSTEM 逻辑可以在此扩展
    const systemParts = [];
    if (meta && meta.lang === 'zh') {
      systemParts.push('你是 Ask ECET 的 AI 支持助手，面向幼儿教育与家长。');
    } else {
      systemParts.push('You are Ask ECET, an AI support assistant for early childhood teachers and parents.');
    }
    if (meta && meta.context) {
      systemParts.push('[Context] ' + meta.context);
    }
    const system = systemParts.join('\n\n');

    // 调 Anthropic
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-latest',
        max_tokens: 800,
        system,
        messages: [{ role: 'user', content }]
      })
    });

    const data = await r.json();
    const reply = (data.content || [])
      .map(b => b.text || '')
      .join('') || (meta && meta.lang === 'zh' ? '请稍后再试。' : 'Please try again.');

    // 存 AI 回复
    messages.push({
      id: messages.length + 1,
      user_id: user.id,
      type,
      from_role: 'assistant',
      content: reply,
      meta: { from: 'anthropic', ...(meta || {}) },
      created_at: new Date().toISOString()
    });

    res.json({ reply });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'SERVER_ERROR' });
  }
});

// 健康检查
app.get('/health', async (req, res) => {
  // 内存版后端，只要进程活着就视为 ok
  res.json({ ok: true });
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log('ECET backend listening on port', port);
});

