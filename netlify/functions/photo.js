// Проксирует фото товара из Telegram по file_id, не раскрывая BOT_TOKEN клиенту.
const BOT_TOKEN = process.env.BOT_TOKEN;

exports.handler = async (event) => {
  // file_id приходит последним сегментом пути (см. netlify.toml: /photo/*),
  // а не query-параметром — подстановка именованных плейсхолдеров вида :id
  // в query-строку redirect'а официально не гарантируется Netlify и на практике
  // не сработала, поэтому передаём id через путь (:splat), это надёжно.
  const segments = event.path.split('/').filter(Boolean);
  const fileId = segments[segments.length - 1];
  if (!fileId || fileId === 'photo' || !BOT_TOKEN) {
    return { statusCode: 404, body: 'Not found' };
  }
  try {
    const infoResp = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    const info = await infoResp.json();
    if (!info.ok) {
      return { statusCode: 404, body: 'Not found' };
    }
    const fileResp = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${info.result.file_path}`);
    if (!fileResp.ok) {
      return { statusCode: 404, body: 'Not found' };
    }
    const buffer = Buffer.from(await fileResp.arrayBuffer());
    const contentType = fileResp.headers.get('content-type') || 'image/jpeg';
    return {
      statusCode: 200,
      headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400' },
      body: buffer.toString('base64'),
      isBase64Encoded: true,
    };
  } catch (e) {
    return { statusCode: 500, body: 'Error' };
  }
};
