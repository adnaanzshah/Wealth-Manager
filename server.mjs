import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // Binds to all network interfaces

// Disable caching so Git updates reflect instantly on browser refresh
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// JSON and URL-encoded body parser for upcoming APIs
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets (CSS, JS, assets)
app.use(express.static(__dirname));

// Health check endpoint
app.get('/api/health', (req, res) => {
  const version = fs.existsSync(path.join(__dirname, 'VERSION'))
    ? fs.readFileSync(path.join(__dirname, 'VERSION'), 'utf8').trim()
    : '2.0.0';

  res.json({
    status: 'online',
    version,
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Root entry point: serves index.html (or main.html)
app.get('/', (req, res) => {
  const indexPath = path.join(__dirname, 'index.html');
  const mainPath = path.join(__dirname, 'main.html');

  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else if (fs.existsSync(mainPath)) {
    res.sendFile(mainPath);
  } else {
    res.status(404).send('Neither index.html nor main.html found in project root.');
  }
});

// Start listening
app.listen(PORT, HOST, () => {
  console.log(`\n=================================================`);
  console.log(` Wealth Manager v2.0 Web Server Active`);
  console.log(` Local Phone Access  : http://localhost:${PORT}`);
  console.log(` Local Network Access: http://127.0.0.1:${PORT}`);
  console.log(`=================================================\n`);
});