const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const Database = require('better-sqlite3');

// ─── Config ──────────────────────────────────────────────
const PORT = process.env.PORT || 3030;
const JWT_SECRET = process.env.JWT_SECRET || 'flipi-secret-key-change-in-production';
const STORAGE_ROOT = process.env.DATA_ROOT || process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname;
const DATA_DIR = path.join(STORAGE_ROOT, 'data');
const UPLOADS_DIR = path.join(STORAGE_ROOT, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'flipi.db');
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_MS = 7 * ONE_DAY_MS;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ─── Database init ───────────────────────────────────────
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS hero (
    id INTEGER PRIMARY KEY DEFAULT 1,
    title TEXT NOT NULL DEFAULT 'Tu antojo favorito, en cada bocado',
    subtitle TEXT NOT NULL DEFAULT 'Mini hotcakes, crepps, sushi de crepp y rollos — todo fresco, artesanal y para compartir.',
    cta_text TEXT NOT NULL DEFAULT '¡Pide Aquí!',
    background_image TEXT DEFAULT 'Menú_Flipi.png',
    badge_text TEXT DEFAULT '🍯 Hecho con amor en casa'
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    image TEXT DEFAULT '',
    active INTEGER DEFAULT 1,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    image TEXT DEFAULT '',
    tag TEXT DEFAULT 'Promo',
    link_text TEXT DEFAULT 'Ver Promo',
    active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS about (
    id INTEGER PRIMARY KEY DEFAULT 1,
    title TEXT NOT NULL DEFAULT 'Sobre Nosotros',
    paragraphs TEXT DEFAULT '[]',
    quote TEXT DEFAULT '"Pequeños en tamaño, gigantes en sabor"'
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
  );
`);

// Migration: add price column if missing
try {
  const cols = db.prepare("PRAGMA table_info(products)").all();
  if (!cols.some(c => c.name === 'price')) {
    db.prepare("ALTER TABLE products ADD COLUMN price REAL DEFAULT 0").run();
  }
} catch(e) { console.log('Migration notice:', e.message); }

// Insert default data if empty
const heroCount = db.prepare('SELECT COUNT(*) as c FROM hero').get().c;
if (heroCount === 0) {
  db.prepare('INSERT INTO hero DEFAULT VALUES').run();
}

const productCount = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
if (productCount === 0) {
  const insertProduct = db.prepare('INSERT INTO products (name, description, image, sort_order, price) VALUES (?, ?, ?, ?, ?)');
  insertProduct.run('Mini Hotcakes', 'Esponjositos con fresas y nutella', 'Sticker_Largo_Flipi.png', 1, 8000);
  insertProduct.run('Crepps', 'Rellenas de tus sabores favoritos', 'Sticker_redondo_Flipi.png', 2, 7000);
  insertProduct.run('Sushi de Crepp', 'La fusión perfecta entre oriente y lo dulce', 'Primera publicación.png', 3, 10000);
  insertProduct.run('Rollos de Chocolate', 'Suaves, cremosos e irresistibles', 'Menú_Flipi.png', 4, 9000);
}

const newsCount = db.prepare('SELECT COUNT(*) as c FROM news').get().c;
if (newsCount === 0) {
  const insertNews = db.prepare('INSERT INTO news (title, subtitle, image, tag) VALUES (?, ?, ?, ?)');
  insertNews.run('2x1 en Sushi de Frutas', 'Lleva dos órdenes de sushi de crepp con fruta fresca por el precio de una. ¡Corre que vuelan!', 'Primera publicación.png', '🌟 Promo');
  insertNews.run('Nuevo: Crepp de Oreo', 'Llegó la crepp más cremosa y crujiente. Galleta Oreo, crema de avellanas y fresas.', 'Menú_Flipi.png', '🍫 Nuevo');
  insertNews.run('Combo Familiar Flipí', '6 mini hotcakes + 4 crepps + 2 bebidas. El plan perfecto para compartir en casa.', 'Sticker_Largo_Flipi.png', '🔥 Imperdible');
}

const aboutCount = db.prepare('SELECT COUNT(*) as c FROM about').get().c;
if (aboutCount === 0) {
  const defaultParagraphs = JSON.stringify([
    'Flipí nació de un sueño: llevar lo dulce a cada hogar con un toque casero y mucho corazón. Cada mini hotcake, cada crepp, cada bocado está hecho con ingredientes frescos, amor y la dedicación de quien cree que la felicidad sí cabe en un postre.',
    'Gracias por apoyar este emprendimiento colombiano. Hechos con amor, frescos y para compartir.'
  ]);
  db.prepare('INSERT INTO about (paragraphs) VALUES (?)').run(defaultParagraphs);
}

const settingsCount = db.prepare('SELECT COUNT(*) as c FROM settings').get().c;
if (settingsCount === 0) {
  const insertSetting = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  insertSetting.run('whatsapp', '573001234567');
  insertSetting.run('instagram', 'flipi.col');
  insertSetting.run('email', 'flipi.postres@gmail.com');
  insertSetting.run('phone', '+57 300 123 4567');
  insertSetting.run('address', 'Medellín, Colombia');
  insertSetting.run('hours', 'Lun–Sáb: 10:00 am – 9:00 pm');
  insertSetting.run('footer_description', 'Postres artesanales colombianos, hechos con amor para compartir momentos especiales.');
  insertSetting.run('footer_bottom_text', '© 2026 Flipí. El flip perfecto del antojo.');
  insertSetting.run('nequi', '3001234567');
  insertSetting.run('daviplata', '3001234567');
  insertSetting.run('instagram_embed', '');
  insertSetting.run('meta_description', 'Mini hotcakes, crepps, sushi de crepp y rollos de chocolate artesanales en Medellín. Hechos con amor, frescos y para compartir.');
  insertSetting.run('meta_image', '');
}

const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (userCount === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run('admin', hash);
}

// ─── Helpers ──────────────────────────────────────────────
function getSettings() {
  const rows = db.prepare('SELECT * FROM settings').all();
  const s = {};
  rows.forEach(function(r) { s[r.key] = r.value; });
  return s;
}

function getAboutData() {
  const about = db.prepare('SELECT * FROM about WHERE id = 1').get();
  about.paragraphs = JSON.parse(about.paragraphs || '[]');
  return about;
}

function getBootstrapData() {
  return {
    hero: db.prepare('SELECT * FROM hero WHERE id = 1').get(),
    products: db.prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, id ASC').all(),
    news: db.prepare('SELECT * FROM news WHERE active = 1 ORDER BY id DESC').all(),
    about: getAboutData(),
    settings: getSettings()
  };
}

// ─── Express ─────────────────────────────────────────────
const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOADS_DIR, {
  etag: true,
  immutable: true,
  maxAge: ONE_WEEK_MS
}));

app.get('/health', function(req, res) {
  res.json({ ok: true });
});

app.get('/', function(req, res) {
  let html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf-8');
  try {
    const bootstrap = getBootstrapData();
    const s = bootstrap.settings;
    const baseUrl = req.protocol + '://' + req.get('host');
    const title = 'Flipí — Tu antojo favorito, en cada bocado';
    const desc = s.meta_description || 'Mini hotcakes, crepps, sushi de crepp y rollos de chocolate artesanales en Medellín. Hechos con amor, frescos y para compartir.';
    const img = s.meta_image
      ? (s.meta_image.match(/^https?:\/\//) ? s.meta_image : baseUrl + '/' + s.meta_image)
      : (baseUrl + '/Menú_Flipi.png');
    const heroImage = bootstrap.hero && bootstrap.hero.background_image
      ? bootstrap.hero.background_image
      : 'Menú_Flipi.png';
    const heroImageUrl = heroImage.match(/^https?:\/\//) ? heroImage : (baseUrl + '/' + heroImage);
    html = html.replace(/\{\{META_TITLE\}\}/g, title);
    html = html.replace(/\{\{META_DESCRIPTION\}\}/g, desc);
    html = html.replace(/\{\{META_IMAGE\}\}/g, img);
    html = html.replace(/\{\{META_URL\}\}/g, baseUrl + '/');
    html = html.replace(/\{\{HERO_IMAGE_PRELOAD\}\}/g, '<link rel="preload" as="image" href="' + heroImageUrl + '" />');
  } catch(e) { console.warn('meta injection error', e); }
  res.set('Cache-Control', 'no-store');
  res.send(html);
});

app.use(express.static(__dirname, {
  etag: true,
  maxAge: ONE_DAY_MS,
  setHeaders: function(res, filePath) {
    if (/\.(png|jpg|jpeg|gif|webp|svg|pdf)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
      return;
    }
    if (/\.html$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-store');
    }
  }
}));

// ─── Multer (image uploads) ─────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = /\.(png|jpg|jpeg|gif|webp)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error('Solo imágenes PNG, JPG, GIF, WebP'));
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

// ─── Auth middleware ─────────────────────────────────────
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No autorizado' });
  }
  try {
    const token = header.split(' ')[1];
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// ─── Auth routes ─────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, username: user.username });
});

app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ username: req.user.username });
});

// ─── Hero routes ─────────────────────────────────────────
app.get('/api/hero', (req, res) => {
  const hero = db.prepare('SELECT * FROM hero WHERE id = 1').get();
  res.json(hero);
});

app.put('/api/hero', authMiddleware, upload.single('background_image'), (req, res) => {
  const { title, subtitle, cta_text, badge_text } = req.body;
  let bg = req.body.background_image;
  if (req.file) bg = `uploads/${req.file.filename}`;
  db.prepare('UPDATE hero SET title=?, subtitle=?, cta_text=?, background_image=?, badge_text=? WHERE id=1')
    .run(title, subtitle, cta_text, bg, badge_text);
  res.json({ success: true });
});

// ─── Products routes ─────────────────────────────────────
app.get('/api/products', (req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY sort_order ASC, id ASC').all();
  res.json(products);
});

app.get('/api/products/active', (req, res) => {
  const products = db.prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, id ASC').all();
  res.json(products);
});

app.post('/api/products', authMiddleware, upload.single('image'), (req, res) => {
  const { name, description, sort_order, price } = req.body;
  let image = req.body.image || '';
  if (req.file) image = `uploads/${req.file.filename}`;
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM products').get().m;
  const parsedOrder = parseInt(sort_order, 10);
  const order = parsedOrder > 0 ? parsedOrder : maxSort + 1;
  const result = db.prepare('INSERT INTO products (name, description, image, sort_order, price) VALUES (?, ?, ?, ?, ?)')
    .run(name, description, image, order, parseFloat(price) || 0);
  res.json({ success: true, id: result.lastInsertRowid });
});

app.put('/api/products/sort', authMiddleware, (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'Se requiere un array de ids' });
  const update = db.prepare('UPDATE products SET sort_order = ? WHERE id = ?');
  const tx = db.transaction(function(ids) {
    ids.forEach(function(id, i) { update.run(i + 1, id); });
  });
  tx(ids);
  res.json({ success: true });
});

app.put('/api/products/:id', authMiddleware, upload.single('image'), (req, res) => {
  const { name, description, active, sort_order, price } = req.body;
  let image = req.body.image;
  if (req.file) image = `uploads/${req.file.filename}`;
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Producto no encontrado' });
  db.prepare('UPDATE products SET name=?, description=?, image=?, active=?, sort_order=?, price=? WHERE id=?')
    .run(name ?? existing.name, description ?? existing.description, image ?? existing.image, active ?? existing.active, sort_order ?? existing.sort_order, price !== undefined ? parseFloat(price) : existing.price, req.params.id);
  res.json({ success: true });
});

app.delete('/api/products/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

app.patch('/api/products/:id/toggle', authMiddleware, (req, res) => {
  const p = db.prepare('SELECT active FROM products WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Producto no encontrado' });
  db.prepare('UPDATE products SET active = ? WHERE id = ?').run(p.active ? 0 : 1, req.params.id);
  res.json({ success: true, active: !p.active });
});

// ─── News routes ─────────────────────────────────────────
app.get('/api/news', (req, res) => {
  const news = db.prepare('SELECT * FROM news ORDER BY id DESC').all();
  res.json(news);
});

app.get('/api/news/active', (req, res) => {
  const news = db.prepare('SELECT * FROM news WHERE active = 1 ORDER BY id DESC').all();
  res.json(news);
});

app.post('/api/news', authMiddleware, upload.single('image'), (req, res) => {
  const { title, subtitle, tag, link_text } = req.body;
  let image = req.body.image || '';
  if (req.file) image = `uploads/${req.file.filename}`;
  const result = db.prepare('INSERT INTO news (title, subtitle, image, tag, link_text) VALUES (?, ?, ?, ?, ?)')
    .run(title, subtitle, image, tag || 'Promo', link_text || 'Ver Promo');
  res.json({ success: true, id: result.lastInsertRowid });
});

app.put('/api/news/:id', authMiddleware, upload.single('image'), (req, res) => {
  const { title, subtitle, tag, link_text, active } = req.body;
  let image = req.body.image;
  if (req.file) image = `uploads/${req.file.filename}`;
  const existing = db.prepare('SELECT * FROM news WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Noticia no encontrada' });
  db.prepare('UPDATE news SET title=?, subtitle=?, image=?, tag=?, link_text=?, active=? WHERE id=?')
    .run(title ?? existing.title, subtitle ?? existing.subtitle, image ?? existing.image, tag ?? existing.tag, link_text ?? existing.link_text, active ?? existing.active, req.params.id);
  res.json({ success: true });
});

app.delete('/api/news/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM news WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

app.patch('/api/news/:id/toggle', authMiddleware, (req, res) => {
  const n = db.prepare('SELECT active FROM news WHERE id = ?').get(req.params.id);
  if (!n) return res.status(404).json({ error: 'Noticia no encontrada' });
  db.prepare('UPDATE news SET active = ? WHERE id = ?').run(n.active ? 0 : 1, req.params.id);
  res.json({ success: true, active: !n.active });
});

// ─── About routes ────────────────────────────────────────
app.get('/api/about', (req, res) => {
  res.json(getAboutData());
});

app.put('/api/about', authMiddleware, (req, res) => {
  const { title, paragraphs, quote } = req.body;
  db.prepare('UPDATE about SET title=?, paragraphs=?, quote=? WHERE id=1')
    .run(title, JSON.stringify(paragraphs || []), quote);
  res.json({ success: true });
});

// ─── Settings routes ──────────────────────────────────────
app.get('/api/settings', (req, res) => {
  res.json(getSettings());
});

app.get('/api/bootstrap', (req, res) => {
  res.json(getBootstrapData());
});

app.put('/api/settings', authMiddleware, (req, res) => {
  const insert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const allowed = ['whatsapp', 'instagram', 'email', 'phone', 'address', 'hours', 'footer_description', 'footer_bottom_text', 'nequi', 'daviplata', 'instagram_embed', 'meta_description', 'meta_image'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      insert.run(key, req.body[key]);
    }
  }
  res.json({ success: true });
});

// ─── Change password ─────────────────────────────────────
app.put('/api/password', authMiddleware, (req, res) => {
  const { current, newPassword } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(current, user.password)) {
    return res.status(400).json({ error: 'Contraseña actual incorrecta' });
  }
  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, req.user.id);
  res.json({ success: true });
});

// ─── Image upload (standalone) ──────────────────────────
app.post('/api/upload', authMiddleware, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se subió ningún archivo' });
  res.json({ url: `uploads/${req.file.filename}`, filename: req.file.filename });
});

// ─── Serve admin.html on /admin ─────────────────────────
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// ─── Start ───────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Flipi corriendo en puerto ${PORT}`);
  console.log(`Storage root: ${STORAGE_ROOT}`);
  console.log(`Panel admin: /admin`);
});
