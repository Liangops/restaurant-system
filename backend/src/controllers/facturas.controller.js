const db = require('../config/database');
const { calcularTotales, redondear } = require('../utils/totales');

const TIPOS_FACTURA = ['E31', 'E32']; // E31 crédito fiscal, E32 consumo
const TIPOS_SECUENCIA = ['E31', 'E32', 'E33', 'E34'];
const METODOS_PAGO = ['efectivo', 'tarjeta', 'transferencia'];
const ESTADOS = ['pagada', 'pendiente', 'anulada'];

const SELECT_FACTURA = `
  SELECT f.*, c.tipo AS tipo_cuenta, m.nombre AS mesa,
         cl.nombre AS cliente, cl.rnc_cedula AS cliente_rnc
  FROM facturas f
  LEFT JOIN cuentas c ON c.id = f.cuenta_id
  LEFT JOIN mesas m ON m.id = c.mesa_id
  LEFT JOIN clientes cl ON cl.id = f.cliente_id
`;

const armarDetalle = (id) => {
  const factura = db.prepare(`${SELECT_FACTURA} WHERE f.id = ?`).get(id);
  if (!factura) return null;
  factura.items = db.prepare('SELECT * FROM factura_items WHERE factura_id = ? ORDER BY id').all(id);
  return factura;
};

/* ---------- Facturas ---------- */

// GET /api/facturas?estado=pagada&desde=2026-11-01&hasta=2026-11-30&limite=100
// Las fechas de las facturas se guardan en hora local (YYYY-MM-DD HH:MM:SS)
const listar = (req, res) => {
  const condiciones = [];
  const params = [];

  if (req.query.estado) {
    if (!ESTADOS.includes(req.query.estado)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }
    condiciones.push('f.estado = ?');
    params.push(req.query.estado);
  }

  if (req.query.desde) {
    condiciones.push('date(f.fecha) >= date(?)');
    params.push(req.query.desde);
  }

  if (req.query.hasta) {
    condiciones.push('date(f.fecha) <= date(?)');
    params.push(req.query.hasta);
  }

  const limite = Math.min(Number(req.query.limite) || 100, 500);
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

  const facturas = db
    .prepare(`${SELECT_FACTURA} ${where} ORDER BY f.id DESC LIMIT ?`)
    .all(...params, limite);

  res.json(facturas);
};

// GET /api/facturas/:id
const obtener = (req, res) => {
  const factura = armarDetalle(req.params.id);
  if (!factura) {
    return res.status(404).json({ error: 'Factura no encontrada' });
  }
  res.json(factura);
};

// POST /api/facturas   { cuenta_id, tipo_ecf, metodo_pago, cliente_id }
// Factura una cuenta abierta: asigna el e-NCF, descuenta el inventario y libera la mesa.
const facturar = (req, res) => {
  const tipoEcf = req.body.tipo_ecf || 'E32';
  const metodo = req.body.metodo_pago || 'efectivo';
  const cuentaId = Number(req.body.cuenta_id);

  if (!cuentaId) {
    return res.status(400).json({ error: 'La cuenta es obligatoria' });
  }
  if (!TIPOS_FACTURA.includes(tipoEcf)) {
    return res.status(400).json({ error: 'El tipo de comprobante debe ser E31 o E32' });
  }
  if (!METODOS_PAGO.includes(metodo)) {
    return res.status(400).json({ error: 'El método de pago debe ser efectivo, tarjeta o transferencia' });
  }

  const emitir = db.transaction(() => {
    const cuenta = db.prepare('SELECT * FROM cuentas WHERE id = ?').get(cuentaId);
    if (!cuenta) return { status: 404, error: 'Cuenta no encontrada' };
    if (cuenta.estado !== 'abierta') return { status: 409, error: 'La cuenta ya está cerrada' };

    const items = db.prepare('SELECT * FROM cuenta_items WHERE cuenta_id = ? ORDER BY id').all(cuenta.id);
    if (items.length === 0) return { status: 400, error: 'La cuenta no tiene productos' };

    // Cliente (obligatorio con RNC o cédula para crédito fiscal)
    const clienteId = req.body.cliente_id || cuenta.cliente_id || null;
    let cliente = null;
    if (clienteId) {
      cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(clienteId);
      if (!cliente) return { status: 400, error: 'El cliente indicado no existe' };
    }
    if (tipoEcf === 'E31' && (!cliente || !cliente.rnc_cedula)) {
      return { status: 400, error: 'El crédito fiscal (E31) requiere un cliente con RNC o cédula' };
    }

    // Siguiente número disponible del rango autorizado
    const secuencia = db
      .prepare(
        `SELECT * FROM secuencias_ecf
         WHERE tipo_ecf = ? AND activa = 1 AND siguiente <= hasta
           AND (fecha_vencimiento IS NULL OR fecha_vencimiento >= date('now', 'localtime'))
         ORDER BY id LIMIT 1`
      )
      .get(tipoEcf);

    if (!secuencia) {
      return {
        status: 409,
        error: `No hay una secuencia disponible para ${tipoEcf}. Registra el rango autorizado por la DGII.`
      };
    }

    // e-NCF: tipo (3 caracteres, ej. E32) + secuencia de 10 dígitos
    const encf = `${tipoEcf}${String(secuencia.siguiente).padStart(10, '0')}`;
    db.prepare('UPDATE secuencias_ecf SET siguiente = siguiente + 1 WHERE id = ?').run(secuencia.id);

    // La propina legal solo aplica al consumo en mesa
    const totales = calcularTotales(items, { propina: cuenta.tipo === 'mesa' });

    const resultado = db
      .prepare(
        `INSERT INTO facturas
           (cuenta_id, cliente_id, tipo_ecf, encf, fecha, subtotal, itbis, propina, total, metodo_pago)
         VALUES (?, ?, ?, ?, datetime('now', 'localtime'), ?, ?, ?, ?, ?)`
      )
      .run(cuenta.id, clienteId, tipoEcf, encf, totales.subtotal, totales.itbis, totales.propina, totales.total, metodo);

    const facturaId = resultado.lastInsertRowid;

    const insertarItem = db.prepare(
      `INSERT INTO factura_items (factura_id, producto_id, descripcion, cantidad, precio_unitario, itbis_aplica, total)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const leerProducto = db.prepare('SELECT stock FROM productos WHERE id = ?');
    const actualizarStock = db.prepare('UPDATE productos SET stock = ? WHERE id = ?');
    const registrarMovimiento = db.prepare(
      `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo)
       VALUES (?, 'salida', ?, ?)`
    );

    // Se descuenta del inventario lo que haya disponible (el stock nunca queda negativo).
    // Si faltó stock, se avisa en la respuesta.
    const advertencias = [];

    for (const item of items) {
      insertarItem.run(
        facturaId,
        item.producto_id,
        item.descripcion,
        item.cantidad,
        item.precio_unitario,
        item.itbis_aplica,
        redondear(item.cantidad * item.precio_unitario)
      );

      const producto = leerProducto.get(item.producto_id);
      const descontar = Math.min(item.cantidad, Math.max(producto.stock, 0));

      if (descontar > 0) {
        actualizarStock.run(redondear(producto.stock - descontar), item.producto_id);
        registrarMovimiento.run(item.producto_id, descontar, `Venta ${encf}`);
      }

      if (descontar < item.cantidad) {
        advertencias.push({ producto: item.descripcion, faltante: redondear(item.cantidad - descontar) });
      }
    }

    // Cierra la cuenta: la mesa queda libre
    db.prepare(
      "UPDATE cuentas SET estado = 'facturada', cerrada_en = CURRENT_TIMESTAMP, cliente_id = ? WHERE id = ?"
    ).run(clienteId, cuenta.id);

    return { id: facturaId, advertencias };
  });

  const resultado = emitir();

  if (resultado.error) {
    return res.status(resultado.status).json({ error: resultado.error });
  }

  res.status(201).json({ ...armarDetalle(resultado.id), advertencias: resultado.advertencias });
};

// POST /api/facturas/:id/anular   { motivo }
// Solo se puede anular mientras no se haya enviado ni aceptado en la DGII.
const anular = (req, res) => {
  const motivo = (req.body.motivo || '').trim();
  if (!motivo) {
    return res.status(400).json({ error: 'El motivo de la anulación es obligatorio' });
  }

  const ejecutar = db.transaction(() => {
    const factura = db.prepare('SELECT * FROM facturas WHERE id = ?').get(req.params.id);
    if (!factura) return { status: 404, error: 'Factura no encontrada' };
    if (factura.estado === 'anulada') return { status: 409, error: 'La factura ya está anulada' };

    if (!['pendiente', 'rechazado'].includes(factura.estado_dgii)) {
      return {
        status: 409,
        error: 'Esta factura ya fue enviada o aceptada por la DGII. Se corrige con una nota de crédito (E34).'
      };
    }

    // Devuelve al inventario exactamente lo que se descontó en la venta
    const descontado = db
      .prepare(
        `SELECT producto_id, SUM(cantidad) AS cantidad
         FROM movimientos_inventario
         WHERE tipo = 'salida' AND motivo = ?
         GROUP BY producto_id`
      )
      .all(`Venta ${factura.encf}`);

    const leerProducto = db.prepare('SELECT stock FROM productos WHERE id = ?');
    const actualizarStock = db.prepare('UPDATE productos SET stock = ? WHERE id = ?');
    const registrarEntrada = db.prepare(
      `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo)
       VALUES (?, 'entrada', ?, ?)`
    );

    for (const fila of descontado) {
      const producto = leerProducto.get(fila.producto_id);
      actualizarStock.run(redondear(producto.stock + fila.cantidad), fila.producto_id);
      registrarEntrada.run(fila.producto_id, fila.cantidad, `Anulación ${factura.encf}`);
    }

    db.prepare(
      `UPDATE facturas
       SET estado = 'anulada', anulada_en = datetime('now', 'localtime'), motivo_anulacion = ?
       WHERE id = ?`
    ).run(motivo, factura.id);

    return { id: factura.id };
  });

  const resultado = ejecutar();

  if (resultado.error) {
    return res.status(resultado.status).json({ error: resultado.error });
  }

  res.json(armarDetalle(resultado.id));
};

/* ---------- Secuencias de e-NCF ---------- */

// GET /api/facturas/secuencias
const listarSecuencias = (req, res) => {
  const secuencias = db
    .prepare(
      `SELECT *, (hasta - siguiente + 1) AS disponibles
       FROM secuencias_ecf
       ORDER BY id DESC`
    )
    .all();
  res.json(secuencias);
};

// POST /api/facturas/secuencias   { tipo_ecf, desde, hasta, fecha_vencimiento }
const crearSecuencia = (req, res) => {
  const tipoEcf = req.body.tipo_ecf;
  const desde = Number(req.body.desde);
  const hasta = Number(req.body.hasta);
  const vencimiento = (req.body.fecha_vencimiento || '').trim() || null;

  if (!TIPOS_SECUENCIA.includes(tipoEcf)) {
    return res.status(400).json({ error: 'El tipo debe ser E31, E32, E33 o E34' });
  }
  if (!Number.isInteger(desde) || !Number.isInteger(hasta) || desde < 1 || hasta < desde || hasta > 9999999999) {
    return res.status(400).json({ error: 'El rango no es válido (desde y hasta son números enteros, hasta ≥ desde)' });
  }
  if (vencimiento && !/^\d{4}-\d{2}-\d{2}$/.test(vencimiento)) {
    return res.status(400).json({ error: 'La fecha de vencimiento debe tener el formato AAAA-MM-DD' });
  }

  const solapada = db
    .prepare('SELECT id FROM secuencias_ecf WHERE tipo_ecf = ? AND desde <= ? AND hasta >= ?')
    .get(tipoEcf, hasta, desde);
  if (solapada) {
    return res.status(409).json({ error: 'El rango se solapa con una secuencia ya registrada' });
  }

  const resultado = db
    .prepare(
      `INSERT INTO secuencias_ecf (tipo_ecf, desde, hasta, siguiente, fecha_vencimiento)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(tipoEcf, desde, hasta, desde, vencimiento);

  res.status(201).json(db.prepare('SELECT * FROM secuencias_ecf WHERE id = ?').get(resultado.lastInsertRowid));
};

module.exports = { listar, obtener, facturar, anular, listarSecuencias, crearSecuencia };