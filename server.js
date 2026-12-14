import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // Прокси-запрос к API AvtoVinCod (токен берётся безопасно из настроек Render)
  if (url.pathname === '/api/avtovincod' && req.method === 'GET') {
    const token = process.env.AVTOVINCOD_API_TOKEN;
    if (!token) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Токен AVTOVINCOD_API_TOKEN не задан в настройках сервера' }));
      return;
    }

    const method = url.searchParams.get('method') || '';
    if (!/^[a-z0-9_-]+$/i.test(method)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Некорректный метод API' }));
      return;
    }

    const targetUrl = new URL(`https://api.avtovincod.ru/${method}`);
    for (const [key, value] of url.searchParams.entries()) {
      if (key !== 'method' && value) {
        targetUrl.searchParams.set(key, value);
      }
    }

    try {
      const apiResponse = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json'
        }
      });

      const data = await apiResponse.text();
      res.writeHead(apiResponse.status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(data);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Ошибка соединения с AvtoVinCod', details: err.message }));
    }
    return;
  }

  // Отдача главной страницы интерфейса
  if (url.pathname === '/' || url.pathname === '/index.html') {
    try {
      const html = await fs.readFile(path.join(__dirname, 'index.html'), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Сервер TradeIn Desk работает. Следующий шаг — добавить файл index.html.');
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TradeIn Desk running on port ${PORT}`);
});
