import { useState, useEffect } from 'react';

const styles = {
  page: {
    maxWidth: '860px',
    margin: '0 auto',
    padding: '2rem',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    color: '#111',
  },
  heading: { marginBottom: '0.25rem' },
  subtext: { color: '#555', marginTop: 0, marginBottom: '2rem' },
  card: {
    background: '#f7f7f7',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    padding: '1.5rem',
    marginBottom: '2rem',
  },
  cardTitle: { margin: '0 0 1rem 0', fontSize: '1.1rem' },
  label: { display: 'block', fontWeight: '500', marginBottom: '1rem' },
  input: {
    display: 'block',
    width: '100%',
    padding: '0.5rem 0.75rem',
    marginTop: '0.35rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '0.95rem',
    fontFamily: 'monospace',
  },
  btnPrimary: {
    padding: '0.55rem 1.25rem',
    background: '#0070f3',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.95rem',
    marginTop: '0.5rem',
  },
  btnDanger: {
    padding: '0.3rem 0.75rem',
    background: '#dc2626',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.85rem',
  },
  error: { color: '#dc2626', margin: '0 0 0.75rem 0', fontSize: '0.9rem' },
  success: { color: '#16a34a', margin: '0 0 0.75rem 0', fontSize: '0.9rem' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  th: {
    padding: '0.65rem 1rem',
    textAlign: 'left',
    background: '#efefef',
    border: '1px solid #ddd',
    fontWeight: '600',
  },
  td: { padding: '0.65rem 1rem', border: '1px solid #ddd', verticalAlign: 'middle' },
  mono: { fontFamily: 'monospace' },
  link: { color: '#0070f3', textDecoration: 'none' },
  empty: { color: '#888', fontStyle: 'italic' },
  jsonBox: {
    background: '#1e1e1e',
    color: '#d4d4d4',
    padding: '1rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
    fontFamily: 'monospace',
    whiteSpace: 'pre',
    overflowX: 'auto',
    marginTop: '0.5rem',
  },
};

export default function Admin() {
  const [rewrites, setRewrites] = useState([]);
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  // Map of destination → validation result
  const [validation, setValidation] = useState({});

  useEffect(() => {
    fetchRewrites();
  }, []);

  async function fetchRewrites() {
    const res = await fetch('/api/rewrites');
    const data = await res.json();
    const list = data.rewrites || [];
    setRewrites(list);
    // Validate each destination in the background
    list.forEach(r => checkDestination(r.destination));
  }

  async function checkDestination(dest) {
    if (validation[dest] !== undefined) return; // already checked
    setValidation(v => ({ ...v, [dest]: 'checking' }));
    try {
      const res = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: dest }),
      });
      const data = await res.json();
      setValidation(v => ({ ...v, [dest]: data.ok ? 'ok' : data.reason || 'error' }));
    } catch {
      setValidation(v => ({ ...v, [dest]: 'error' }));
    }
  }

  async function addRewrite(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      // Validate destination before saving
      const check = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination }),
      });
      const checkData = await check.json();
      if (!checkData.ok) {
        // Still allow saving but show a warning
        if (checkData.reason === 'protected-staging') {
          setError('⚠️ This URL is a protected Framer staging site — it requires Framer login and cannot be proxied. Publish the page publicly in Framer first, or use Framer\'s built-in password protection.');
          setLoading(false);
          return;
        }
      }

      const res = await fetch('/api/rewrites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, destination }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to add rewrite');
      } else {
        setSource('');
        setDestination('');
        setSuccess(`Rewrite added — preview it at ${source.startsWith('/') ? source : '/' + source}`);
        setRewrites(data.rewrites || []);
        setValidation(v => ({ ...v, [destination]: checkData.ok ? 'ok' : checkData.reason || 'error' }));
      }
    } catch {
      setError('Network error. Is the server running?');
    } finally {
      setLoading(false);
    }
  }

  async function deleteRewrite(src) {
    setError('');
    setSuccess('');
    const res = await fetch('/api/rewrites', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: src }),
    });
    const data = await res.json();
    setRewrites(data.rewrites || []);
  }

  const jsonPreview = JSON.stringify({ rewrites }, null, 2);

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Framer Viewer — Admin</h1>
      <p style={styles.subtext}>
        Add URL rewrites so QA testers can preview Framer pages via a stable path on this server.
      </p>

      {/* Add form */}
      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Add Rewrite</h2>
        {error && <p style={styles.error}>{error}</p>}
        {success && <p style={styles.success}>{success}</p>}
        <form onSubmit={addRewrite}>
          <label style={styles.label}>
            Source path
            <input
              style={styles.input}
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="/securingai"
              pattern="^\/.*"
              title="Must start with /"
              required
            />
          </label>
          <label style={styles.label}>
            Destination URL
            <input
              style={styles.input}
              type="url"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="https://orange-sheets-502305.framer.app/securingai"
              required
            />
          </label>
          <button style={styles.btnPrimary} type="submit" disabled={loading}>
            {loading ? 'Adding…' : 'Add Rewrite'}
          </button>
        </form>
      </div>

      {/* Rewrites table */}
      <h2>Active Rewrites</h2>
      {rewrites.length === 0 ? (
        <p style={styles.empty}>No rewrites configured yet.</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Source path</th>
              <th style={styles.th}>Destination URL</th>
              <th style={styles.th}>Preview link</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rewrites.map((r) => {
              const vState = validation[r.destination];
              const isProtected = vState === 'protected-staging';
              return (
                <tr key={r.source}>
                  <td style={{ ...styles.td, ...styles.mono }}>{r.source}</td>
                  <td style={{ ...styles.td, wordBreak: 'break-all' }}>
                    {r.destination}
                    {isProtected && (
                      <span title="Protected Framer staging site — cannot be proxied" style={{ marginLeft: '0.5rem', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', borderRadius: '4px', padding: '0.1rem 0.4rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        🔒 protected
                      </span>
                    )}
                    {vState === 'ok' && validation[r.destination] && (() => {
                      const isFigma = r.destination.includes('figma.com');
                      return isFigma ? (
                        <span title="Figma embed — uses iframe" style={{ marginLeft: '0.5rem', background: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd', borderRadius: '4px', padding: '0.1rem 0.4rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                          🎨 figma
                        </span>
                      ) : (
                        <span title="Public site — server-side proxy" style={{ marginLeft: '0.5rem', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', borderRadius: '4px', padding: '0.1rem 0.4rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                          ✓ public
                        </span>
                      );
                    })()}
                  </td>
                  <td style={styles.td}>
                    <a href={r.source} target="_blank" rel="noreferrer" style={styles.link}>
                      Open preview ↗
                    </a>
                  </td>
                  <td style={styles.td}>
                    <button style={styles.btnDanger} onClick={() => deleteRewrite(r.source)}>
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* JSON preview */}
      {rewrites.length > 0 && (
        <>
          <h2 style={{ marginTop: '2rem' }}>Current rewrites.json</h2>
          <div style={styles.jsonBox}>{jsonPreview}</div>
        </>
      )}
    </div>
  );
}
