const db = require('../config/database');

const TIPOS = ['entrada', 'salida', 'ajuste'];

const redondear = (n) => Math.round(n * 100) / 100;

const SELECT_MOVIMIENTO = `
  SELECT m.*, p.nombre AS producto, p.unidad
  FROM movimientos_inventario m
  JOIN productos p ON p.id = m.producto_id
`;

// GET /api/inventario/movimientos?producto_id=1&tipo=entrada&limite=100
const listar = (req, res) => {
  const condiciones = [];
  const params = [];

  if (req.query.producto_id) {
    condiciones.push('m.producto_id = ?');
    params.push(Number(req.query.producto_id));
  }

  if (req.query.tipo) {
    if (!TIPOS.includes(req.query.tipo)) {
      return res.status(400).json({ error: 'Tipo de movimiento inválido' });
    }
    condiciones.push('m.tipo = ?');
    params.push(req.query.tipo);
  }

  const limite = Math.min(Number(req.query.limite) || 100, 500);
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

  const movimientos = db
    .prepare(`${SELECT_MOVIMIENTO} ${where} ORDER BY m.id DESC LIMIT ?`)
    .all(...params, limite);

  res.json(movimientos);
};

// POST /api/inventario/movimientos
// entrada: suma "cantidad" al stock
// salida:  resta "cantidad" del stock (no permite quedar en negativo)
// ajuste:  "cantidad" es el stock contado; se guarda la diferencia con el stock actual
const crear = (req, res) => {
  const { producto_id, tipo } = req.body;
  const cantidad = Number(req.body.cantidad);
  const motivo = (req.body.motivo || '').trim() || null;

  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ error: 'El tipo debe ser entrada, salida o ajuste' });
  }
  if (!producto_id) {
    return res.status(400).json({ error: 'El producto es obligatorio' });
  }
  if (Number.isNaN(cantidad)) {
    return res.status(400).json({ error: 'La cantidad debe ser un número' });
  }
  if (tipo !== 'ajuste' && cantidad <= 0) {
    return res.status(400).json({ error: 'La cantidad debe ser mayor a 0' });
  }
  if (tipo === 'ajuste' && cantidad < 0) {
    return res.status(400).json({ error: 'El stock contado no puede ser negativo' });
  }

  const registrar = db.transaction(() => {
    const producto = db
      .prepare('SELECT id, stock, activo FROM productos WHERE id = ?')
      .get(producto_id);

    if (!producto || !producto.activo) {
      return { status: 404, error: 'Producto no encontrado' };
    }

    let nuevoStock;
    let cantidadMovimiento;

    if (tipo === 'entrada') {
      nuevoStock = redondear(producto.stock + cantidad);
      cantidadMovimiento = cantidad;
    } else if (tipo === 'salida') {
      if (cantidad > producto.stock) {
        return { status: 409, error: `Stock insuficiente: solo hay ${producto.stock} disponible` };
      }
      nuevoStock = redondear(producto.stock - cantidad);
      cantidadMovimiento = cantidad;
    } else {
      nuevoStock = redondear(cantidad);
      cantidadMovimiento = redondear(nuevoStock - producto.stock);
      if (cantidadMovimiento === 0) {
        return { status: 400, error: 'El stock contado es igual al stock actual' };
      }
    }

    db.prepare('UPDATE productos SET stock = ? WHERE id = ?').run(nuevoStock, producto.id);

    const resultado = db
      .prepare(
        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo)
         VALUES (?, ?, ?, ?)`
      )
      .run(producto.id, tipo, cantidadMovimiento, motivo);

    return { id: resultado.lastInsertRowid, stock_actual: nuevoStock };
  });

  const resultado = registrar();

  if (resultado.error) {
    return res.status(resultado.status).json({ error: resultado.error });
  }

  const movimiento = db.prepare(`${SELECT_MOVIMIENTO} WHERE m.id = ?`).get(resultado.id);
  res.status(201).json({ ...movimiento, stock_actual: resultado.stock_actual });
};

module.exports = { listar, crear };