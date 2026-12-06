import { sql, q } from '../lib/db.js';
import { isAuthed } from '../lib/auth.js';

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_BYTES = 500_000; // keep rows small; a trip is a JSON document

// One endpoint for everything:
//   GET    /api/trips            -> list (id, name, dates only)
//   GET    /api/trips?id=…       -> full trip
//   POST   /api/trips            -> create {name, data}
//   PUT    /api/trips?id=…       -> save {name, data, updated_at}  (409 if someone else saved first)
//   DELETE /api/trips?id=…
export default async function handler(req, res) {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Login required' });
  if (!sql) return res.status(500).json({ error: 'DATABASE_URL is not set' });

  const id = req.query.id;
  if (id && !UUID.test(id)) return res.status(400).json({ error: 'Bad id' });

  try {
    if (req.method === 'GET' && !id) {
      const rows = await q(() => sql`
        SELECT id, name, data->>'start' AS start, data->>'end' AS "end", updated_at
        FROM trips ORDER BY coalesce(data->>'start', '9999') DESC, created_at DESC`);
      return res.status(200).json(rows);
    }
    if (req.method === 'GET') {
      const rows = await q(() => sql`SELECT id, name, data, updated_at FROM trips WHERE id = ${id}`);
      return rows[0] ? res.status(200).json(rows[0]) : res.status(404).json({ error: 'Not found' });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const { name, data, updated_at } = req.body || {};
      if (!name || typeof name !== 'string') return res.status(400).json({ error: 'Name required' });
      const json = JSON.stringify(data || {});
      if (json.length > MAX_BYTES) return res.status(413).json({ error: 'Trip too large' });

      if (req.method === 'POST') {
        const rows = await q(() => sql`
          INSERT INTO trips (name, data) VALUES (${name}, ${json}::jsonb) RETURNING id, name, data, updated_at`);
        return res.status(201).json(rows[0]);
      }
      if (!id) return res.status(400).json({ error: 'id required' });
      const rows = await q(() => sql`
        UPDATE trips SET name = ${name}, data = ${json}::jsonb, updated_at = now()
        WHERE id = ${id} AND (${updated_at ?? null}::timestamptz IS NULL OR date_trunc('milliseconds', updated_at) = ${updated_at ?? null}::timestamptz)
        RETURNING id, name, data, updated_at`);
      if (rows[0]) return res.status(200).json(rows[0]);
      return res.status(409).json({ error: 'This trip was changed somewhere else. Reload to see the latest version.' });
    }

    if (req.method === 'DELETE' && id) {
      await q(() => sql`DELETE FROM trips WHERE id = ${id}`);
      return res.status(204).end();
    }
    res.status(405).end();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Database error' });
  }
}
