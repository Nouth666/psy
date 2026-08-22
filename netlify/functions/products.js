const { execute } = require('./_turso');

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  let sql =
    'SELECT id, category_id, brand, title, size, defects, price, stock, photos FROM products WHERE active=1';
  const args = [];

  if (q.category_id) {
    sql += ' AND category_id=?';
    args.push(parseInt(q.category_id, 10));
  }
  if (q.q) {
    sql += ' AND (title LIKE ? OR brand LIKE ?)';
    const like = `%${q.q}%`;
    args.push(like, like);
  }
  if (q.brand) {
    sql += ' AND brand=?';
    args.push(q.brand);
  }
  if (q.price_min) {
    sql += ' AND price >= ?';
    args.push(parseInt(q.price_min, 10));
  }
  if (q.price_max) {
    sql += ' AND price <= ?';
    args.push(parseInt(q.price_max, 10));
  }
  if (q.sizes) {
    const sizes = q.sizes.split(',').filter(Boolean);
    if (sizes.length) {
      sql += ` AND size IN (${sizes.map(() => '?').join(',')})`;
      args.push(...sizes);
    }
  }
  const sort = q.sort || 'default';
  if (sort === 'cheap') sql += ' ORDER BY price ASC';
  else if (sort === 'expensive') sql += ' ORDER BY price DESC';
  else if (sort === 'new') sql += ' ORDER BY id DESC';
  else sql += ' ORDER BY id ASC';

  try {
    const res = await execute(sql, args);
    const products = res.rows.map((p) => ({
      id: p.id,
      category_id: p.category_id,
      brand: p.brand,
      title: p.title,
      size: p.size,
      defects: p.defects,
      price: p.price,
      stock: p.stock,
      photos: (p.photos || '').split(',').filter(Boolean),
    }));
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=15' },
      body: JSON.stringify(products),
    };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: String(e.message || e) }) };
  }
};
