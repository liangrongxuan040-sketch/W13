const {
  getSql,
  ensureTables,
  hashPassword,
  verifyPassword,
  getUserFromRequest,
  setSessionCookie,
  clearSessionCookie
} = require('../lib/db');

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const user = getUserFromRequest(req);
      return res.status(200).json({ user: user || null });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: '不支援的請求方法' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { action } = body;

    if (action === 'logout') {
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    const sql = getSql();
    await ensureTables(sql);

    if (action === 'register') {
      const email = (body.email || '').trim().toLowerCase();
      const name = (body.name || '').trim();
      const password = body.password || '';

      if (!email || !name || password.length < 6) {
        return res.status(400).json({ error: '請填寫 Email、暱稱，且密碼至少 6 個字' });
      }

      const existing = await sql`SELECT id FROM users WHERE email = ${email}`;
      if (existing.length > 0) {
        return res.status(409).json({ error: '這個 Email 已經註冊過了' });
      }

      const passwordHash = hashPassword(password);
      const inserted = await sql`
        INSERT INTO users (email, name, password_hash)
        VALUES (${email}, ${name}, ${passwordHash})
        RETURNING id, email, name
      `;
      const user = inserted[0];
      setSessionCookie(res, user);
      return res.status(201).json({ user });
    }

    if (action === 'login') {
      const email = (body.email || '').trim().toLowerCase();
      const password = body.password || '';

      if (!email || !password) {
        return res.status(400).json({ error: '請輸入 Email 與密碼' });
      }

      const rows = await sql`
        SELECT id, email, name, password_hash
        FROM users
        WHERE email = ${email}
      `;
      if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        return res.status(401).json({ error: 'Email 或密碼不正確' });
      }

      const user = { id: rows[0].id, email: rows[0].email, name: rows[0].name };
      setSessionCookie(res, user);
      return res.status(200).json({ user });
    }

    return res.status(400).json({ error: '無效的操作' });
  } catch (err) {
    console.error('Auth API error:', err);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
};
