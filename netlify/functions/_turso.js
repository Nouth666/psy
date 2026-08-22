// Минимальный HTTP-клиент Turso (v2/pipeline), без сторонних SDK.
// Используется всеми функциями каталога/заказов.

const TURSO_URL = process.env.TURSO_URL;
const TURSO_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;

function enc(v) {
  if (v === null || v === undefined) return { type: 'null', value: null };
  if (typeof v === 'boolean') return { type: 'integer', value: String(v ? 1 : 0) };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: String(v) };
  }
  return { type: 'text', value: String(v) };
}

function dec(cell) {
  switch (cell.type) {
    case 'null':
      return null;
    case 'integer':
      return parseInt(cell.value, 10);
    case 'float':
      return parseFloat(cell.value);
    case 'text':
      return cell.value;
    case 'blob':
      return cell.base64;
    default:
      return cell.value;
  }
}

async function batch(statements) {
  if (!TURSO_URL || !TURSO_AUTH_TOKEN) {
    throw new Error('TURSO_URL / TURSO_AUTH_TOKEN не заданы в переменных окружения Netlify');
  }
  const requests = statements.map(([sql, args]) => ({
    type: 'execute',
    stmt: { sql, args: (args || []).map(enc) },
  }));
  requests.push({ type: 'close' });

  const resp = await fetch(`${TURSO_URL}/v2/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TURSO_AUTH_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(`Turso HTTP ${resp.status}: ${JSON.stringify(data)}`);
  }

  const results = [];
  for (const item of data.results.slice(0, statements.length)) {
    if (item.type === 'error') {
      throw new Error(`Turso SQL error: ${JSON.stringify(item.error)}`);
    }
    const res = item.response.result;
    const cols = (res.cols || []).map((c) => c.name);
    const rows = (res.rows || []).map((row) => {
      const obj = {};
      row.forEach((cell, i) => {
        obj[cols[i]] = dec(cell);
      });
      return obj;
    });
    results.push({
      rows,
      lastInsertRowid: res.last_insert_rowid != null ? parseInt(res.last_insert_rowid, 10) : null,
      affectedRowCount: res.affected_row_count || 0,
    });
  }
  return results;
}

async function execute(sql, args) {
  const [result] = await batch([[sql, args || []]]);
  return result;
}

module.exports = { execute, batch };
