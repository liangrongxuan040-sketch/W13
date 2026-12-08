const { getSql, ensureTables, getUserFromRequest } = require('../lib/db');

module.exports = async function handler(req, res) {
  try {
    const user = getUserFromRequest(req);
    if (!user) {
      return res.status(401).json({ error: '請先登入會員' });
    }

    const sql = getSql();
    await ensureTables(sql);

    if (req.method === 'GET') {
      const pets = await sql`
        SELECT id, name, species, size, note, created_at
        FROM pets
        WHERE user_id = ${user.id}
        ORDER BY id DESC
      `;
      return res.status(200).json({ pets });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const name = (body.name || '').trim();
      const species = (body.species || '').trim();
      const size = (body.size || '').trim();
      const note = (body.note || '').trim();

      if (!name || !species || !size) {
        return res.status(400).json({ error: '請填寫毛孩名字、種類與體型' });
      }

      const inserted = await sql`
        INSERT INTO pets (user_id, name, species, size, note)
        VALUES (${user.id}, ${name}, ${species}, ${size}, ${note})
        RETURNING id, name, species, size, note, created_at
      `;
      return res.status(201).json({ pet: inserted[0] });
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query && req.query.id);
      if (!id) {
        return res.status(400).json({ error: '缺少毛孩編號' });
      }

      const deleted = await sql`
        DELETE FROM pets
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id
      `;
      if (deleted.length === 0) {
        return res.status(404).json({ error: '找不到這筆毛孩資料' });
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: '不支援的請求方法' });
  } catch (err) {
    console.error('Pets API error:', err);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
};
