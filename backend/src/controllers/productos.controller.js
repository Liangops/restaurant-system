const db = require('../config/database');

const SELECT_PRODUCTO = `
  SELECT p.*, c.nombre AS categoria
  FROM productos p
  LEFT JOIN categorias c ON c.id = p.categoria_id
`;

// Valida y normaliza los datos del body. Devuelve { error } o { datos }
const validar = (body) => {
  const nombre = (body.nombre || '').trim();
  if (!nombre) return { error: 'El nombre es obligatorio' };

  const precio = Number(body.precio ?? 0);
  const costo = Number(body.costo ?? 0);
  const stock = Number(body.stock ?? 0);
  const stockMinimo = Number(body.stock_minimo ?? 0);

  if ([precio, costo, stock, stockMinimo].some((n) => Number.isNaN(n) || n < 0)) {
    return { error: 'Precio, costo y stock deben ser números mayores o iguales a 0' };
  }

  const categoriaId = body.categoria_id ? Number(body.categoria_id) : null;
  if (categoriaId) {
    const existe = db.prepare('SELECT id FROM categorias WHERE id = ?').get(categoriaId);
    if (!existe) return { error: 'La categoría indicada no existe' };
  }

  return {
    datos: {
      nombre,
      categoria_id: categoriaId,
      precio,
      costo,
      stock,
      stock_minimo: stockMinimo,
      unidad: (body.unidad || 'unidad').trim()
    }
  };
};

// GET /api/productos?categoria_id=1&buscar=pizza&activo=1
const listar = (req, res) => {
  const condiciones = [];
  const params = [];

  if (req.query.activo !== undefined) {
    condiciones.push('p.activo = ?');
    params.push(Number(req.query.activo));
  } else {
    condiciones.push('p.activo = 1');
  }

  if (req.query.categoria_id) {
    condiciones.push('p.categoria_id = ?');
    params.push(Number(req.query.categoria_id));
  }

  if (req.query.buscar) {
    condiciones.push('p.nombre LIKE ?');
    params.push(`%${req.query.buscar}%`);
  }

  const sql = `${SELECT_PRODUCTO} WHERE ${condiciones.join(' AND ')} ORDER BY p.nombre`;
  res.json(db.prepare(sql).all(...params));
};

// GET /api/productos/:id
const obtener = (req, res) => {
  const producto = db.prepare(`${SELECT_PRODUCTO} WHERE p.id = ?`).get(req.params.id);
  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }
  res.json(producto);
};

// POST /api/productos
const crear = (req, res) => {
  const { error, datos } = validar(req.body);
  if (error) return res.status(400).json({ error });

  const insertar = db.transaction(() => {
    const resultado = db
      .prepare(
        `INSERT INTO productos (nombre, categoria_id, precio, costo, stock, stock_minimo, unidad)
         VALUES (@nombre, @categoria_id, @precio, @costo, @stock, @stock_minimo, @unidad)`
      )
      .run(datos);

    const id = resultado.lastInsertRowid;

    // Si arranca con stock, se registra como movimiento de inventario
    if (datos.stock > 0) {
      db.prepare(
        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo)
         VALUES (?, 'entrada', ?, 'Stock inicial')`
      ).run(id, datos.stock);
    }

    return id;
  });

  const id = insertar();
  res.status(201).json(db.prepare(`${SELECT_PRODUCTO} WHERE p.id = ?`).get(id));
};

// PUT /api/productos/:id
// El stock NO se modifica aquí: se maneja desde el módulo de inventario
const actualizar = (req, res) => {
  const existente = db.prepare('SELECT id FROM productos WHERE id = ?').get(req.params.id);
  if (!existente) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  const { error, datos } = validar(req.body);
  if (error) return res.status(400).json({ error });

  db.prepare(
    `UPDATE productos
     SET nombre = @nombre, categoria_id = @categoria_id, precio = @precio,
         costo = @costo, stock_minimo = @stock_minimo, unidad = @unidad
     WHERE id = @id`
  ).run({ ...datos, id: req.params.id });

  res.json(db.prepare(`${SELECT_PRODUCTO} WHERE p.id = ?`).get(req.params.id));
};

// DELETE /api/productos/:id  (baja lógica: se conserva el historial de facturas)
const eliminar = (req, res) => {
  const resultado = db.prepare('UPDATE productos SET activo = 0 WHERE id = ?').run(req.params.id);
  if (resultado.changes === 0) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }
  res.json({ mensaje: 'Producto desactivado' });
};

module.exports = { listar, obtener, crear, actualizar, eliminar };