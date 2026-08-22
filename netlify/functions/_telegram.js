// Проверка подписи Telegram.WebApp.initData и отправка уведомлений админам.
const crypto = require('crypto');

function verifyInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const pairs = [...params.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const calcHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    if (calcHash !== hash) return null;
    return Object.fromEntries(pairs);
  } catch (e) {
    return null;
  }
}

async function notifyAdmins(botToken, adminIds, text) {
  await Promise.all(
    adminIds.map(async (id) => {
      try {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: id, text, parse_mode: 'HTML' }),
        });
      } catch (e) {
        // best-effort — заказ уже сохранён в БД, потеря уведомления не критична
      }
    })
  );
}

module.exports = { verifyInitData, notifyAdmins };
