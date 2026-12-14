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
  'accidents-rt',
  'accidents',
  'probeg',
  'taxi',
  'sharing',
  'osago',
  'service',
  'offers',
  'price',
  'lawsuits',
  'autopark',
  'plate-history',
  'enforcement',
  'fines',
  'fines-gmp'
]);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'Trade-In Desk' }));
    return;
  }

  // Прокси к api.avtovincod.ru (токен берётся из настроек Render)
  if (url.pathname === '/api/avtovincod' && req.method === 'GET') {
    const token = process.env.AVTOVINCOD_API_TOKEN;
    if (!token) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: 0,
        error: 'Не задан AVTOVINCOD_API_TOKEN в настройках Render (Environment Variables)'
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
      const apiResponse = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(55000)
      });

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
        error: 'Таймаут или ошибка связи с AvtoVinCod',
        details: err.message
      }));
    }
    return;
  }

  // Отдача вашего index.html
  if (url.pathname === '/' || url.pathname === '/index.html') {
    try {
      const html = await fs.readFile(path.join(__dirname, 'index.html'), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Файл index.html не найден в репозитории');
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Trade-In Desk running on port ${PORT}`);
});
