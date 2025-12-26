const WebSocket = require('ws');
const express = require('express');
const http = require('http');
const mysql = require('mysql2');

const app = express();
const server = http.createServer(app);

// ================== MIDDLEWARE ==================
app.use(express.json()); // WAJIB, TANPA INI BODY KOSONG

// ================== DATABASE ==================
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'klinik_hewan',
  port: 3306   // WAJIB ADA
});

db.connect(err => {
  if (err) {
    console.error('Gagal konek DB:', err);
    return;
  }
  console.log('MySQL Connected');
});

db.query("SELECT DATABASE()", (err, rows) => {
  console.log("NODE DB AKTIF:", rows);
});

db.query("DESCRIBE hewan", (err, rows) => {
  console.log("STRUKTUR TABEL HEWAN (NODE):", rows);
});

// ================== WEBSOCKET ==================
const wss = new WebSocket.Server({
  server,
  path: '/hewan'
});

const clients = new Set();

wss.on('connection', ws => {
  clients.add(ws);
  console.log('WS client connected. Total:', clients.size);

  ws.on('close', () => {
    clients.delete(ws);
    console.log('WS client disconnected. Total:', clients.size);
  });
});

function broadcast(event, data) {
  const msg = JSON.stringify({ event, data });
  clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) {
      c.send(msg);
    }
  });
}

// ================== REST API ==================

// ===== GET ALL =====
app.get('/api/hewan', (req, res) => {
  db.query('SELECT * FROM hewan', (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json(err);
    }
    res.json(results);
  });
});

// ===== CREATE =====
app.post('/api/hewan', (req, res) => {

  console.log("BODY CREATE:", req.body);

  const { nama, jenis, umur, pemilik } = req.body;

  const sql = `
    INSERT INTO hewan (nama, jenis, umur, pemilik)
    VALUES (?, ?, ?, ?)
  `;

  db.query(
    sql,
    [nama, jenis, umur, pemilik],
    (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).json(err);
      }

      res.json({
        idHewan: result.insertId,
        nama, jenis, umur, pemilik
      });
    }
  );
});

// ===== UPDATE =====
app.put('/api/hewan/:idHewan', (req, res) => {

  const id = req.params.idHewan;
  const { nama, jenis, umur, pemilik } = req.body;

  const sql = `
    UPDATE hewan
    SET nama=?, jenis=?, umur=?, pemilik=?
    WHERE idHewan=?
  `;

  db.query(
    sql,
    [nama, jenis, umur, pemilik, id],
    err => {
      if (err) {
        console.error(err);
        return res.status(500).json(err);
      }

      res.json({ success: true });
    }
  );
});

// ===== DELETE =====
app.delete('/api/hewan/:idHewan', (req, res) => {
  const id = req.params.idHewan;

  db.query(
    'DELETE FROM hewan WHERE idHewan = ?',
    [id],
    err => {
      if (err) {
        console.error(err);
        return res.status(500).json(err);
      }

      broadcast('delete', { idHewan: id });
      res.json({ success: true });
    }
  );
});

// ================== START SERVER ==================
const PORT = 3000;
server.listen(PORT, () => {
  console.log(`REST API : http://localhost:${PORT}/api/hewan`);
  console.log(`WebSocket: ws://localhost:${PORT}/hewan`);
});