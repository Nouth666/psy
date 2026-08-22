const { execute, batch } = require('./_turso');

exports.handler = async () => {
  try {
    const [catsRes, brandsRes, settingsRes] = await batch([
      ['SELECT id, name, size_type FROM categories ORDER BY sort_order, id', []],
      ["SELECT DISTINCT brand FROM products WHERE active=1 AND brand<>'' ORDER BY brand", []],
      [
        "SELECT key, value FROM settings WHERE key IN ('shop_name','seller_username','channel_username','currency','avito_link','tg_review_link','purchase_terms_text')",
        [],
      ],
    ]);

    const settings = {};
    settingsRes.rows.forEach((r) => {
      settings[r.key] = r.value;
    });

    const body = {
      shop_name: settings.shop_name || 'psy',
      seller_username: settings.seller_username || 'kopypastb',
      channel_username: settings.channel_username || 'psy874',
      currency: settings.currency || '₽',
      categories: catsRes.rows.map((c) => ({ id: c.id, name: c.name, size_type: c.size_type })),
      brands: brandsRes.rows.map((b) => b.brand),
      avito_link: settings.avito_link || '',
      tg_review_link: settings.tg_review_link || '',
      purchase_terms_text: settings.purchase_terms_text || '',
    };

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30' },
      body: JSON.stringify(body),
    };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: String(e.message || e) }) };
  }
};
