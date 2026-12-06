import { checkPassword, authCookie, isAuthed, passwordEnabled } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({ authed: isAuthed(req), passwordEnabled: passwordEnabled() });
  }
  if (req.method === 'POST') {
    const { password } = req.body || {};
    if (!checkPassword(password)) {
      await new Promise((r) => setTimeout(r, 800)); // slow down guessing
      return res.status(401).json({ error: 'Wrong password' });
    }
    res.setHeader('Set-Cookie', authCookie());
    return res.status(200).json({ authed: true });
  }
  res.status(405).end();
}
