const { execute } = require('./_turso');
const { verifyInitData, notifyAdmins } = require('./_telegram');

const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_IDS = (process.env.ADMIN_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: 'bad json' }) };
  }

  const items = body.items || [];
  const total = body.total || 0;
  if (!items.length) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: 'empty cart' }) };
  }

  let username = body.username || '';
  let userId = null;
  if (body.init_data && BOT_TOKEN) {
    const verified = verifyInitData(body.init_data, BOT_TOKEN);
    if (verified && verified.user) {
      try {
        const u = JSON.parse(verified.user);
        userId = u.id;
        username = u.username || username;
      } catch (e) {
        // игнорируем некорректный user-блок, оставляем username из body
      }
    }
  }

  try {
    const res = await execute(
      'INSERT INTO orders(user_id, username, items_json, total, created_at) VALUES (?,?,?,?,?)',
      [userId, username || '', JSON.stringify(items), total, Math.floor(Date.now() / 1000)]
    );
    const orderId = res.lastInsertRowid;

    if (BOT_TOKEN && ADMIN_IDS.length) {
      const lines = [`🧾 <b>Новый заказ #${orderId}</b>`];
      if (username) lines.push(`👤 Клиент: @${username}`);
      lines.push('');
      items.forEach((it) => {
        lines.push(
          `• ${it.brand || ''} ${it.title || ''} (${it.size || ''}) x${it.qty || 1} — ${
            (it.price || 0) * (it.qty || 1)
          }₽`
        );
      });
      lines.push('');
      lines.push(`<b>Итого: ${total}₽</b>`);
      await notifyAdmins(BOT_TOKEN, ADMIN_IDS, lines.join('\n'));
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true, order_id: orderId }),
    };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: String(e.message || e) }) };
  }
};
