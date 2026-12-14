import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;

const ALLOWED_METHODS = new Set([
  'gos2vin',
  'vin2gos',
  'brief',
  'decode',
  'vin',
  'body',
  'vin-archive',
  'score',
  'score-body',
  'pledge',
  'lizing',
  'elpts',
  'customs',
  'customs-fts',
  'accidents',
  'accidents-rt',
  'europrotocol',
  'hidden-damage',
  'recalls',
  'probeg',
  'taxi',
  'sharing',
  'osago',
  'osago-history',
  'service',
  'offers',
  'price',
  'pros-cons',
  'lawsuits',
  'autopark',
  'plate-history',
  'enforcement',
  'fines',
  'fines-gis'
]);

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 100_000) reject(new Error('Payload too large'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'Trade-In Desk Autoteka Style' }));
    return;
  }

  if (url.pathname === '/api/avtovincod' && (req.method === 'GET' || req.method === 'POST')) {
    const token = process.env.AVTOVINCOD_API_TOKEN;
    if (!token) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: 0,
        code: 'NO_SERVER_TOKEN',
        error: 'Токен AVTOVINCOD_API_TOKEN не задан в Environment Variables на Render'
      }));
      return;
    }

    const method = (url.searchParams.get('method') || '').trim();
    if (!ALLOWED_METHODS.has(method)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: 0, error: `Метод не разрешён: ${method}` }));
      return;
    }

    const targetUrl = new URL(`https://api.avtovincod.ru/${method}`);
    for (const [key, value] of url.searchParams.entries()) {
      if (key !== 'method' && value.trim() !== '') {
        targetUrl.searchParams.set(key, value.trim());
      }
    }

    try {
      let rawBody = '';
      if (req.method === 'POST') {
        rawBody = await readBody(req);
      }

      const doFetch = async () => {
        const fetchOptions = {
          method: req.method,
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
          },
          signal: AbortSignal.timeout(150000)
        };
        if (req.method === 'POST') {
          fetchOptions.headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
          fetchOptions.body = rawBody;
        }
        return fetch(targetUrl, fetchOptions);
      };

      let apiResponse = await doFetch();
      if (apiResponse.status === 429) {
        await sleep(1800);
        apiResponse = await doFetch();
      }

      const bodyText = await apiResponse.text();
      res.writeHead(apiResponse.status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(bodyText);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: 0,
        code: 'NETWORK_TIMEOUT',
        error: 'Таймаут или ошибка связи с api.avtovincod.ru',
        details: err.message
      }));
    }
    return;
  }

  if (url.pathname === '/' || url.pathname === '/index.html') {
    try {
      const html = await fs.readFile(path.join(__dirname, 'index.html'), 'utf-8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      });
      res.end(html);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Файл index.html не найден');
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TradeIn Desk listening on port ${PORT}`);
});
