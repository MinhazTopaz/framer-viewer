// Quick-check whether a destination URL is accessible without auth.
// Returns { ok: true, platform } if the page loads, { ok: false, reason } otherwise.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { destination } = req.body ?? {};
  if (!destination) {
    return res.status(400).json({ error: 'destination required' });
  }

  let url;
  try {
    url = new URL(destination);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return res.status(400).json({ error: 'Invalid URL' });
    }
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  // Figma URLs are handled via the official embed API — no proxy needed, always ok.
  if (url.hostname.endsWith('figma.com')) {
    return res.status(200).json({ ok: true, platform: 'figma' });
  }

  try {
    const upstream = await fetch(destination, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
    });

    const finalUrl = upstream.url ?? '';
    if (finalUrl.includes('framer.com/login') || finalUrl.includes('api.framer.com/auth')) {
      return res.status(200).json({ ok: false, reason: 'protected-staging', platform: 'framer' });
    }

    if (upstream.status === 401 || upstream.status === 403) {
      return res.status(200).json({ ok: false, reason: 'auth-required' });
    }

    const platform = url.hostname.endsWith('framer.app') ? 'framer' : 'other';
    return res.status(200).json({ ok: true, status: upstream.status, platform });
  } catch (err) {
    return res.status(200).json({ ok: false, reason: 'fetch-failed', detail: err.message });
  }
}
