import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// Disable caching so CSS/JS changes take effect instantly on refresh
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets with explicit MIME headers
app.use('/css', express.static(path.join(__dirname, 'css'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.css')) {
      res.setHeader('Content-Type', 'text/css');
    }
  }
}));

app.use('/js', express.static(path.join(__dirname, 'js'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript');
    }
  }
}));

app.use(express.static(__dirname));

// Health check endpoint
app.get('/api/health', (req, res) => {
  const versionFile = path.join(__dirname, 'VERSION');
  const version = fs.existsSync(versionFile)
    ? fs.readFileSync(versionFile, 'utf8').trim()
    : '2.0.0';

  res.json({
    status: 'online',
    version,
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Root index router
app.get('/', (req, res) => {
  const target = path.join(__dirname, 'index.html');
  if (fs.existsSync(target)) {
    res.sendFile(target);
  } else {
    res.status(404).send('index.html not found');
  }
});

app.listen(PORT, HOST, () => {
  console.log(`\n=================================================`);
  console.log(` Wealth Manager v2.0 Web Server Active`);
  console.log(` Local Phone Access  : http://localhost:${PORT}`);
  console.log(` Local Network Access: http://127.0.0.1:${PORT}`);
  console.log(`=================================================\n`);
});