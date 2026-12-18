'use strict';
// Gửi tin nhắn qua Zalo Bot (https://bot.zapps.me/docs/): mỗi đơn khách đặt trên web được gửi
// thành tin nhắn tới Zalo của chủ cửa hàng. Mã bot (token) và mã cuộc trò chuyện (chat_id) lưu trong bảng settings.
const HOST = process.env.ZALO_BOT_API || 'https://bot-api.zaloplatforms.com'; // ZALO_BOT_API chỉ dùng khi chạy thử
const MAX = 1900; // Zalo giới hạn 2000 ký tự / tin

async function call(token, method, body, timeoutMs = 10000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${HOST}/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: ctl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) {
      const e = new Error(j.description || `Zalo Bot trả về lỗi ${j.error_code || r.status}`);
      e.code = j.error_code || r.status;
      throw e;
    }
    return j.result;
  } catch (e) {
    if (e.name === 'AbortError') { const x = new Error('Zalo Bot không phản hồi (hết thời gian chờ).'); x.code = 408; throw x; }
    throw e;
  } finally { clearTimeout(timer); }
}

// Cắt tin dài theo dòng để mỗi phần không quá MAX ký tự
function split(text) {
  const parts = []; let cur = '';
  for (const line of String(text).split('\n')) {
    const add = cur ? `${cur}\n${line}` : line;
    if (add.length > MAX && cur) { parts.push(cur); cur = line.slice(0, MAX); } else cur = add.slice(0, MAX);
  }
  if (cur) parts.push(cur);
  return parts;
}

async function sendText(token, chatId, text) {
  for (const part of split(text)) await call(token, 'sendMessage', { chat_id: String(chatId), text: part });
}

// getUpdates không chạy khi bot đã đặt Webhook: gỡ Webhook trước khi chờ tin nhắn
async function clearWebhook(token) {
  try {
    const info = await call(token, 'getWebhookInfo', {});
    if (info && info.url) await call(token, 'deleteWebhook', {});
  } catch (e) { console.error('Zalo Bot: kiểm tra Webhook', e.code, e.message); }
}

// Chờ tin nhắn gửi tới bot trong tối đa totalSec giây (Zalo chỉ trả tin nhắn đến trong lúc đang chờ).
// Dùng khi kết nối: chủ cửa hàng bấm Kết nối rồi nhắn cho bot một tin bất kỳ.
async function latestChat(token, totalSec = 45) {
  await clearWebhook(token);
  const end = Date.now() + totalSec * 1000;
  while (Date.now() < end) {
    const wait = Math.max(5, Math.min(25, Math.round((end - Date.now()) / 1000)));
    try {
      const res = await call(token, 'getUpdates', { timeout: String(wait) }, (wait + 5) * 1000);
      const list = (Array.isArray(res) ? res : [res]).filter(Boolean);
      const ev = list.reverse().find((u) => u.message && u.message.chat && u.message.chat.id);
      if (ev) return { chatId: String(ev.message.chat.id), name: (ev.message.from && ev.message.from.display_name) || '' };
    } catch (e) {
      if (e.code !== 408) throw e; // 408: chưa có tin nhắn mới, chờ tiếp
    }
  }
  return null;
}

const checkToken = (token) => call(token, 'getMe', {});

module.exports = { sendText, latestChat, checkToken, split };
