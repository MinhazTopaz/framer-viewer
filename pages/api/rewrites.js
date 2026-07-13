import fs from 'fs';
import path from 'path';

const DATA_FILE = path.join(process.cwd(), 'data', 'rewrites.json');

function readData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { rewrites: [] };
  }
}

function writeData(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function isValidUrl(str) {
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidSource(str) {
  // Must start with /, no traversal, no query strings, reasonable length
  return (
    typeof str === 'string' &&
    str.startsWith('/') &&
    !str.includes('..') &&
    !str.includes('?') &&
    str.length <= 200 &&
    /^\/[a-zA-Z0-9\-_/]*$/.test(str)
  );
}

export default function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json(readData());
  }

  if (req.method === 'POST') {
    const { source, destination } = req.body ?? {};

    if (!source || !destination) {
      return res.status(400).json({ error: 'source and destination are required' });
    }

    // Normalise: ensure source starts with /
    const normalizedSource = source.startsWith('/') ? source : `/${source}`;

    if (!isValidSource(normalizedSource)) {
      return res
        .status(400)
        .json({ error: 'Invalid source path. Use only letters, numbers, hyphens, underscores, and slashes.' });
    }

    if (!isValidUrl(destination)) {
      return res.status(400).json({ error: 'destination must be a valid http:// or https:// URL' });
    }

    // Block internal redirects to admin/api
    if (normalizedSource === '/admin' || normalizedSource.startsWith('/api/')) {
      return res.status(400).json({ error: 'That source path is reserved.' });
    }

    const data = readData();
    if (data.rewrites.some((r) => r.source === normalizedSource)) {
      return res.status(409).json({ error: `Source "${normalizedSource}" already exists. Delete it first.` });
    }

    data.rewrites.push({ source: normalizedSource, destination });
    writeData(data);
    return res.status(201).json(data);
  }

  if (req.method === 'DELETE') {
    const { source } = req.body ?? {};

    if (!source) {
      return res.status(400).json({ error: 'source is required' });
    }

    const data = readData();
    data.rewrites = data.rewrites.filter((r) => r.source !== source);
    writeData(data);
    return res.status(200).json(data);
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
  return res.status(405).json({ error: 'Method not allowed' });
}
