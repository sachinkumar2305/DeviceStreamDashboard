const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(require('cors')());

const DATA_FILE = path.join(__dirname, '..', '..', 'Challange', 'Challange', 'device_stream_20min.jsonl');
function readLines() {
  const txt = fs.readFileSync(DATA_FILE, 'utf8').trim();
  return txt.split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l));
}

// SSE stream endpoint (1 msg/sec loop)
app.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });

  const lines = fs.readFileSync(DATA_FILE, 'utf-8').trim().split('\n');
  let i = 0;
  const send = () => {
    res.write(`data: ${lines[i]}\n\n`);
    i = (i + 1) % lines.length;
  };
  send();
  const t = setInterval(send, 1000);
  req.on('close', () => clearInterval(t));
});

// Return all data as JSON array (for replay mode)
app.get('/replay-data', (req, res) => {
  try {
    const arr = readLines();
    res.json(arr);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve raw JSONL file for clients that want to download
app.get('/device_stream_20min.jsonl', (req, res) => {
  res.sendFile(DATA_FILE);
});

// Serve built frontend (if present)
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
