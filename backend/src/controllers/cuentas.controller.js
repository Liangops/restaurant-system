const db = require('../config/database');
const { calcularTotales, leerConfiguracion, redondear } = require('../utils/totales');

const TIPOS = ['mesa', 'llevar', 'delivery'];
const ESTADOS = ['abierta', 'facturada', 'cancelada'];

const SELECT_CUENTA = `
  SELECT c.*, m.nombre AS mesa, cl.nombre AS cliente
  FROM cuentas c
  LEFT JOIN mesas m ON m.id = c.mesa_id
  LEFT JOIN clientes cl ON cl.id = c.cliente_id
`;

// La propina legal solo se aplica al consumo en mesa
const opcionesTotales = (cuenta, tasas) => ({ tasas, propina: cuenta.tipo === 'mesa' });

// Cuenta con sus productos y totales
const armarDetalle = (cuenta) => {
  const items = db.prepare('SELECT * FROM cuenta_items WHERE cuenta_id = ? ORDER BY id').all(cuenta.id);
  const totales = calcularTotales(items, opcionesTotales(cuenta));

  return {
    ...cuenta,
    items: items.map((i) => ({ ...i, total: redondear(i.cantidad * i.precio_unitario) })),
    ...totales
  };
};

// Devuelve la cuenta si existe y está abierta; si no, responde el error y devuelve null
const cuentaAbierta = (req, res) => {
  const cuenta = db.prepare(`${SELECT_CUENTA} WHERE c.id = ?`).get(req.params.id);
  if (!cuenta) {
    res.status(404).json({ error: 'Cuenta no encontrada' });
    return null;
  }
  if (cuenta.estado !== 'abierta') {
    res.status(409).json({ error: 'La cuenta ya está cerrada' });
    return null;
  }
  return cuenta;
};

const responderDetalle = (res, id, status = 200) => {
  const cuenta = db.prepare(`${SELECT_CUENTA} WHERE c.id = ?`).get(id);
  res.status(status).json(armarDetalle(cuenta));
};

// Valida el cliente opcional. Devuelve mensaje de error o null
const validarCliente = (clienteId) => {
  if (!clienteId) return null;
  const existe = db.prepare('SELECT id FROM clientes WHERE id = ?').get(clienteId);
  return existe ? null : 'El cliente indicado no existe';
};

// GET /api/cuentas?estado=abierta
const listar = (req, res) => {
  const estado = req.query.estado || 'abierta';
  if (!ESTADOS.includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }

  const cuentas = db.prepare(`${SELECT_CUENTA} WHERE c.estado = ? ORDER BY c.id DESC LIMIT 200`).all(estado);
  if (cuentas.length === 0) return res.json([]);

  const ids = cuentas.map((c) => c.id);
  const items = db
    .prepare(`SELECT * FROM cuenta_items WHERE cuenta_id IN (${ids.map(() => '?').join(',')})`)
    .all(...ids);

  const itemsPorCuenta = {};
  for (const item of items) {
    (itemsPorCuenta[item.cuenta_id] ||= []).push(item);
  }

  const tasas = leerConfiguracion();

  res.json(
    cuentas.map((c) => {
      const lineas = itemsPorCuenta[c.id] || [];
      return {
        ...c,
        num_items: lineas.reduce((suma, i) => suma + i.cantidad, 0),
        ...calcularTotales(lineas, opcionesTotales(c, tasas))
      };
    })
  );
};

// GET /api/cuentas/:id
const obtener = (req, res) => {
  const cuenta = db.prepare(`${SELECT_CUENTA} WHERE c.id = ?`).get(req.params.id);
  if (!cuenta) {
    return res.status(404).json({ error: 'Cuenta no encontrada' });
  }
  res.json(armarDetalle(cuenta));
};

// POST /api/cuentas   { tipo: 'mesa' | 'llevar' | 'delivery', mesa_id, personas, cliente_id, nota }
const crear = (req, res) => {
  const tipo = req.body.tipo || 'mesa';
  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ error: 'El tipo debe ser mesa, llevar o delivery' });
  }

  const personas = Number(req.body.personas ?? 1);
  if (!Number.isInteger(personas) || personas < 1 || personas > 100) {
    return res.status(400).json({ error: 'Las personas deben ser un número entero entre 1 y 100' });
  }

  const errorCliente = validarCliente(req.body.cliente_id);
  if (errorCliente) return res.status(400).json({ error: errorCliente });

  let mesaId = null;

  if (tipo === 'mesa') {
    mesaId = Number(req.body.mesa_id);
    if (!mesaId) {
      return res.status(400).json({ error: 'La mesa es obligatoria' });
    }

    const mesa = db.prepare('SELECT id, activa FROM mesas WHERE id = ?').get(mesaId);
    if (!mesa || !mesa.activa) {
      return res.status(404).json({ error: 'Mesa no encontrada' });
    }

    const abierta = db
      .prepare("SELECT id FROM cuentas WHERE mesa_id = ? AND estado = 'abierta'")
      .get(mesaId);
    if (abierta) {
      return res.status(409).json({ error: 'La mesa ya tiene una cuenta abierta', cuenta_id: abierta.id });
    }
  }

  try {
    const resultado = db
      .prepare(
        `INSERT INTO cuentas (mesa_id, tipo, personas, cliente_id, nota)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(mesaId, tipo, personas, req.body.cliente_id || null, (req.body.nota || '').trim() || null);

    responderDetalle(res, resultado.lastInsertRowid, 201);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'La mesa ya tiene una cuenta abierta' });
    }
    throw err;
  }
};

// PUT /api/cuentas/:id   { personas, cliente_id, nota }
const actualizar = (req, res) => {
  const cuenta = cuentaAbierta(req, res);
  if (!cuenta) return;

  const personas = Number(req.body.personas ?? cuenta.personas);
  if (!Number.isInteger(personas) || personas < 1 || personas > 100) {
    return res.status(400).json({ error: 'Las personas deben ser un número entero entre 1 y 100' });
  }

  const errorCliente = validarCliente(req.body.cliente_id);
  if (errorCliente) return res.status(400).json({ error: errorCliente });

  db.prepare('UPDATE cuentas SET personas = ?, cliente_id = ?, nota = ? WHERE id = ?').run(
    personas,
    req.body.cliente_id || null,
    (req.body.nota || '').trim() || null,
    cuenta.id
  );

  responderDetalle(res, cuenta.id);
};

// POST /api/cuentas/:id/items   { producto_id, cantidad, nota }
const agregarItem = (req, res) => {
  const cuenta = cuentaAbierta(req, res);
  if (!cuenta) return;

  const cantidad = Number(req.body.cantidad ?? 1);
  if (Number.isNaN(cantidad) || cantidad <= 0) {
    return res.status(400).json({ error: 'La cantidad debe ser mayor a 0' });
  }

  const producto = db
    .prepare('SELECT * FROM productos WHERE id = ? AND activo = 1')
    .get(req.body.producto_id);
  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  const nota = (req.body.nota || '').trim() || null;

  // Si el mismo producto (con la misma nota) ya está en la cuenta, se suma la cantidad
  const existente = db
    .prepare(
      `SELECT id FROM cuenta_items
       WHERE cuenta_id = ? AND producto_id = ? AND COALESCE(nota, '') = ?`
    )
    .get(cuenta.id, producto.id, nota || '');

  if (existente) {
    db.prepare('UPDATE cuenta_items SET cantidad = cantidad + ? WHERE id = ?').run(cantidad, existente.id);
  } else {
    db.prepare(
      `INSERT INTO cuenta_items (cuenta_id, producto_id, descripcion, cantidad, precio_unitario, itbis_aplica, nota)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(cuenta.id, producto.id, producto.nombre, cantidad, producto.precio, producto.itbis_aplica, nota);
  }

  responderDetalle(res, cuenta.id, 201);
};

// PUT /api/cuentas/:id/items/:itemId   { cantidad }
const actualizarItem = (req, res) => {
  const cuenta = cuentaAbierta(req, res);
  if (!cuenta) return;

  const cantidad = Number(req.body.cantidad);
  if (Number.isNaN(cantidad) || cantidad <= 0) {
    return res.status(400).json({ error: 'La cantidad debe ser mayor a 0' });
  }

  const resultado = db
    .prepare('UPDATE cuenta_items SET cantidad = ? WHERE id = ? AND cuenta_id = ?')
    .run(cantidad, req.params.itemId, cuenta.id);

  if (resultado.changes === 0) {
    return res.status(404).json({ error: 'Producto no encontrado en la cuenta' });
  }

  responderDetalle(res, cuenta.id);
};

// DELETE /api/cuentas/:id/items/:itemId
const quitarItem = (req, res) => {
  const cuenta = cuentaAbierta(req, res);
  if (!cuenta) return;

  const resultado = db
    .prepare('DELETE FROM cuenta_items WHERE id = ? AND cuenta_id = ?')
    .run(req.params.itemId, cuenta.id);

  if (resultado.changes === 0) {
    return res.status(404).json({ error: 'Producto no encontrado en la cuenta' });
  }

  responderDetalle(res, cuenta.id);
};

// POST /api/cuentas/:id/mover   { mesa_id }  (cambiar la cuenta a otra mesa libre)
const mover = (req, res) => {
  const cuenta = cuentaAbierta(req, res);
  if (!cuenta) return;

  if (cuenta.tipo !== 'mesa') {
    return res.status(400).json({ error: 'Solo se pueden mover las cuentas de mesa' });
  }

  const destino = db.prepare('SELECT id, activa FROM mesas WHERE id = ?').get(req.body.mesa_id);
  if (!destino || !destino.activa) {
    return res.status(404).json({ error: 'Mesa de destino no encontrada' });
  }

  const ocupada = db
    .prepare("SELECT id FROM cuentas WHERE mesa_id = ? AND estado = 'abierta'")
    .get(destino.id);
  if (ocupada) {
    return res.status(409).json({ error: 'La mesa de destino está ocupada' });
  }

  db.prepare('UPDATE cuentas SET mesa_id = ? WHERE id = ?').run(destino.id, cuenta.id);
  responderDetalle(res, cuenta.id);
};

// POST /api/cuentas/:id/cancelar
const cancelar = (req, res) => {
  const cuenta = cuentaAbierta(req, res);
  if (!cuenta) return;

  db.prepare("UPDATE cuentas SET estado = 'cancelada', cerrada_en = CURRENT_TIMESTAMP WHERE id = ?").run(
    cuenta.id
  );

  responderDetalle(res, cuenta.id);
};

module.exports = {
  listar,
  obtener,
  crear,
  actualizar,
  agregarItem,
  actualizarItem,
  quitarItem,
  mover,
  cancelar
};