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
  'vin-archive',
  'score',
  'pledge',
  'accidents-rt',
  'probeg',
  'taxi',
  'sharing',
  'osago',
  'service',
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
    res.end(JSON.stringify({ ok: true, service: 'TradeIn Desk' }));
    return;
  }

  // Прокси-запрос к AvtoVinCod
  if (url.pathname === '/api/avtovincod' && req.method === 'GET') {
    const token = process.env.AVTOVINCOD_API_TOKEN;
    if (!token) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: 0,
        error: 'Токен AVTOVINCOD_API_TOKEN не добавлен в Environment Variables на Render'
      }));
      return;
    }

    const method = (url.searchParams.get('method') || '').trim();
    if (!ALLOWED_METHODS.has(method)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: 0, error: `Неизвестный метод API: ${method}` }));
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
        signal: AbortSignal.timeout(50000)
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

  // Главный экран приложения
  if (url.pathname === '/' || url.pathname === '/index.html') {
    try {
      const html = await fs.readFile(path.join(__dirname, 'index.html'), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Сервер запущен. Добавьте index.html в репозиторий.');
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TradeIn Desk listening on ${PORT}`);
});
