import Head from 'next/head';
import fs from 'fs';
import path from 'path';

const btn = {
  display: 'inline-block',
  marginTop: '1rem',
  padding: '0.5rem 1.25rem',
  borderRadius: '4px',
  textDecoration: 'none',
  fontSize: '0.95rem',
};

// Convert any figma.com share/proto/file/design URL to the official embed URL.
function toFigmaEmbedUrl(url) {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith('figma.com')) return null;
    if (u.pathname.startsWith('/embed')) return url; // already an embed URL
    // proto, file, design share links → embed
    if (/^\/(proto|file|design|board)\//.test(u.pathname)) {
      return `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(url)}`;
    }
    return null;
  } catch {
    return null;
  }
}

export default function Viewer({ source, destination, protectedSite, figmaEmbedUrl }) {
  // Figma — render a full-screen iframe using the embed URL
  if (figmaEmbedUrl) {
    return (
      <>
        <Head>
          <title>Preview — {source}</title>
          <style>{`html, body { margin: 0; padding: 0; overflow: hidden; }`}</style>
        </Head>
        <iframe
          src={figmaEmbedUrl}
          style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
          allowFullScreen
          title={`Figma preview of ${source}`}
        />
      </>
    );
  }

  // Protected / auth-required site
  if (protectedSite) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', background: '#fafafa', padding: '2rem' }}>
        <div style={{ textAlign: 'center', maxWidth: '520px' }}>
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🔒</div>
          <h1 style={{ fontSize: '1.5rem', margin: '0 0 0.75rem' }}>Protected Framer staging site</h1>
          <p style={{ color: '#555', lineHeight: '1.6', marginBottom: '1.5rem' }}>
            <strong>{destination}</strong> requires a Framer account login.
            Assets on this site are gated by Framer&apos;s CDN authentication, so
            server-side proxying cannot work here.
          </p>
          <div style={{ background: '#f0f4ff', border: '1px solid #c7d7ff', borderRadius: '8px', padding: '1rem 1.25rem', textAlign: 'left', marginBottom: '1.5rem', fontSize: '0.9rem', lineHeight: '1.7' }}>
            <strong>To fix this, choose one option in Framer:</strong>
            <ol style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem' }}>
              <li>Publish the page <strong>publicly</strong> (Settings → Publishing → set to Public)</li>
              <li>Or enable Framer&apos;s built-in <strong>password protection</strong> and share the password with QA testers directly</li>
            </ol>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href={destination} target="_blank" rel="noreferrer" style={{ ...btn, background: '#0070f3', color: '#fff' }}>
              Open directly in new tab ↗
            </a>
            <a href="/admin" style={{ ...btn, background: '#eee', color: '#333' }}>
              Back to Admin
            </a>
          </div>
        </div>
      </div>
    );
  }

  // No rewrite found
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', background: '#fafafa' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '4rem', margin: '0 0 0.5rem' }}>404</h1>
        <p style={{ color: '#555' }}>
          No rewrite configured for <code>{source}</code>
        </p>
        <a href="/admin" style={{ ...btn, background: '#0070f3', color: '#fff' }}>
          Go to Admin
        </a>
      </div>
    </div>
  );
}

// Inject a <base> tag so relative URLs in the upstream HTML resolve correctly.
function injectBase(html, destination) {
  try {
    const { origin, pathname } = new URL(destination);
    const dir = pathname.endsWith('/') ? pathname : pathname.split('/').slice(0, -1).join('/') + '/';
    const base = `<base href="${origin}${dir}">`;
    if (html.includes('<head>')) return html.replace('<head>', `<head>${base}`);
    if (/<head\s/i.test(html)) return html.replace(/<head\s[^>]*>/i, `$&${base}`);
    return html;
  } catch {
    return html;
  }
}

export async function getServerSideProps({ params, res }) {
  const slug = params?.slug ?? [];
  const source = `/${slug.join('/')}`;

  if (source.includes('..')) {
    return { props: { source } };
  }

  const dataFile = path.join(process.cwd(), 'data', 'rewrites.json');
  let rewrites = [];

  try {
    const raw = fs.readFileSync(dataFile, 'utf8');
    rewrites = JSON.parse(raw).rewrites ?? [];
  } catch {
    // No data file yet — treat as empty
  }

  const match = rewrites.find((r) => r.source === source) ?? null;

  if (!match) {
    return { props: { source } };
  }

  // Figma URLs — use the official embed format in an iframe (no proxy needed).
  const figmaEmbedUrl = toFigmaEmbedUrl(match.destination);
  if (figmaEmbedUrl) {
    return { props: { source, figmaEmbedUrl } };
  }

  // Server-side proxy for everything else (public Framer sites, other URLs).
  try {
    const upstream = await fetch(match.destination, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'identity',
      },
      redirect: 'follow',
    });

    // Detect Framer auth-protected staging sites.
    const finalUrl = upstream.url ?? '';
    if (finalUrl.includes('framer.com/login') || finalUrl.includes('api.framer.com/auth')) {
      return { props: { source, destination: match.destination, protectedSite: true } };
    }

    const contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8';
    let body = await upstream.text();

    if (contentType.includes('text/html')) {
      body = injectBase(body, match.destination);
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=30');
    res.write(body);
    res.end();
    return { props: {} };
  } catch (err) {
    console.error('[proxy] fetch failed:', err.message);
    return { props: { source, fetchError: err.message } };
  }
}
