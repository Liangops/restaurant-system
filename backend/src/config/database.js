const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Carpeta y archivo de la base de datos
const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(path.join(dataDir, 'restaurante.db'));

// Mejor rendimiento y claves foráneas activas
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/* ---------- Tablas base (inventario y clientes) ---------- */
db.exec(`
  CREATE TABLE IF NOT EXISTS categorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE,
    creado_en TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    categoria_id INTEGER,
    precio REAL NOT NULL DEFAULT 0,
    costo REAL NOT NULL DEFAULT 0,
    stock REAL NOT NULL DEFAULT 0,
    stock_minimo REAL NOT NULL DEFAULT 0,
    unidad TEXT NOT NULL DEFAULT 'unidad',
    activo INTEGER NOT NULL DEFAULT 1,
    creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id)
  );

  CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id INTEGER NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
    cantidad REAL NOT NULL,
    motivo TEXT,
    creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id)
  );

  CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    rnc_cedula TEXT,
    telefono TEXT,
    email TEXT,
    creado_en TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

/* ---------- Migración 2: mesas, cuentas y facturación ----------
   Reemplaza las tablas facturas y factura_items (estaban vacías, el módulo
   de facturación aún no existía). Se ejecuta una sola vez. */
const versionActual = db.pragma('user_version', { simple: true });

if (versionActual < 2) {
  const migrar = db.transaction(() => {
    db.exec(`
      DROP TABLE IF EXISTS factura_items;
      DROP TABLE IF EXISTS facturas;
    `);

    // Los productos pueden estar exentos de ITBIS
    const columnas = db.prepare('PRAGMA table_info(productos)').all().map((c) => c.name);
    if (!columnas.includes('itbis_aplica')) {
      db.exec('ALTER TABLE productos ADD COLUMN itbis_aplica INTEGER NOT NULL DEFAULT 1');
    }

    db.exec(`
      -- Configuración general del negocio
      CREATE TABLE IF NOT EXISTS configuracion (
        clave TEXT PRIMARY KEY,
        valor TEXT NOT NULL
      );

      -- Mesas del salón
      CREATE TABLE IF NOT EXISTS mesas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL UNIQUE,
        capacidad INTEGER NOT NULL DEFAULT 4,
        activa INTEGER NOT NULL DEFAULT 1
      );

      -- Cuentas (pedidos). Una mesa solo puede tener una cuenta abierta.
      -- Las cuentas "llevar" y "delivery" no tienen mesa.
      CREATE TABLE IF NOT EXISTS cuentas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mesa_id INTEGER,
        tipo TEXT NOT NULL DEFAULT 'mesa' CHECK (tipo IN ('mesa', 'llevar', 'delivery')),
        estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'facturada', 'cancelada')),
        personas INTEGER NOT NULL DEFAULT 1,
        cliente_id INTEGER,
        nota TEXT,
        abierta_en TEXT DEFAULT CURRENT_TIMESTAMP,
        cerrada_en TEXT,
        FOREIGN KEY (mesa_id) REFERENCES mesas(id),
        FOREIGN KEY (cliente_id) REFERENCES clientes(id)
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_una_cuenta_abierta_por_mesa
        ON cuentas(mesa_id)
        WHERE estado = 'abierta' AND mesa_id IS NOT NULL;

      -- Lo que consume cada cuenta
      CREATE TABLE IF NOT EXISTS cuenta_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cuenta_id INTEGER NOT NULL,
        producto_id INTEGER NOT NULL,
        descripcion TEXT NOT NULL,
        cantidad REAL NOT NULL,
        precio_unitario REAL NOT NULL,
        itbis_aplica INTEGER NOT NULL DEFAULT 1,
        nota TEXT,
        creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE CASCADE,
        FOREIGN KEY (producto_id) REFERENCES productos(id)
      );

      -- Rangos de e-NCF autorizados por la DGII
      CREATE TABLE IF NOT EXISTS secuencias_ecf (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo_ecf TEXT NOT NULL,
        desde INTEGER NOT NULL,
        hasta INTEGER NOT NULL,
        siguiente INTEGER NOT NULL,
        fecha_vencimiento TEXT,
        activa INTEGER NOT NULL DEFAULT 1,
        creado_en TEXT DEFAULT CURRENT_TIMESTAMP
      );

      -- Facturas. encf = E + tipo (2 dígitos) + secuencia (10 dígitos)
      CREATE TABLE facturas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cuenta_id INTEGER UNIQUE,
        cliente_id INTEGER,
        tipo_ecf TEXT NOT NULL DEFAULT 'E32',
        encf TEXT UNIQUE,
        fecha TEXT DEFAULT CURRENT_TIMESTAMP,
        subtotal REAL NOT NULL DEFAULT 0,
        descuento REAL NOT NULL DEFAULT 0,
        itbis REAL NOT NULL DEFAULT 0,
        propina REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL DEFAULT 0,
        metodo_pago TEXT NOT NULL DEFAULT 'efectivo',
        estado TEXT NOT NULL DEFAULT 'pagada' CHECK (estado IN ('pagada', 'pendiente', 'anulada')),
        estado_dgii TEXT NOT NULL DEFAULT 'pendiente'
          CHECK (estado_dgii IN ('pendiente', 'en_proceso', 'aceptado', 'aceptado_condicional', 'rechazado')),
        codigo_seguridad TEXT,
        anulada_en TEXT,
        motivo_anulacion TEXT,
        creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cuenta_id) REFERENCES cuentas(id),
        FOREIGN KEY (cliente_id) REFERENCES clientes(id)
      );

      CREATE TABLE factura_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        factura_id INTEGER NOT NULL,
        producto_id INTEGER NOT NULL,
        descripcion TEXT NOT NULL,
        cantidad REAL NOT NULL,
        precio_unitario REAL NOT NULL,
        itbis_aplica INTEGER NOT NULL DEFAULT 1,
        total REAL NOT NULL,
        FOREIGN KEY (factura_id) REFERENCES facturas(id) ON DELETE CASCADE,
        FOREIGN KEY (producto_id) REFERENCES productos(id)
      );
    `);
  });

  migrar();
  db.pragma('user_version = 2');
}

/* ---------- Datos iniciales ---------- */
const sembrar = db.transaction(() => {
  // Porcentajes configurables (verifica los valores vigentes con tu contador)
  const insertarConfig = db.prepare('INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)');
  insertarConfig.run('itbis_porcentaje', '18');
  insertarConfig.run('propina_porcentaje', '10');
  insertarConfig.run('nombre_negocio', 'Mi Restaurante');
  insertarConfig.run('rnc_negocio', '');

  // 10 mesas de ejemplo si todavía no hay ninguna
  const totalMesas = db.prepare('SELECT COUNT(*) AS total FROM mesas').get().total;
  if (totalMesas === 0) {
    const insertarMesa = db.prepare('INSERT INTO mesas (nombre, capacidad) VALUES (?, 4)');
    for (let i = 1; i <= 10; i++) insertarMesa.run(`Mesa ${i}`);
  }
});

sembrar();

module.exports = db;

// Si se ejecuta directamente: node src/config/database.js
if (require.main === module) {
  const tablas = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((t) => t.name);
  console.log('Base de datos lista. Tablas:', tablas.join(', '));
  console.log('Mesas:', db.prepare('SELECT COUNT(*) AS total FROM mesas').get().total);
}