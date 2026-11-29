const db = require('../config/database');
const { calcularTotales, leerConfiguracion } = require('../utils/totales');

const obtenerMesa = (id) => db.prepare('SELECT * FROM mesas WHERE id = ?').get(id);

// Valida y normaliza el body. Devuelve { error } o { datos }
const validar = (body) => {
  const nombre = (body.nombre || '').trim();
  if (!nombre) return { error: 'El nombre es obligatorio' };

  const capacidad = Number(body.capacidad ?? 4);
  if (!Number.isInteger(capacidad) || capacidad < 1 || capacidad > 50) {
    return { error: 'La capacidad debe ser un número entero entre 1 y 50' };
  }

  return { datos: { nombre, capacidad } };
};

// GET /api/mesas
// Devuelve cada mesa con su cuenta abierta (si tiene) y lo que lleva consumido
const listar = (req, res) => {
  const mesas = db.prepare('SELECT * FROM mesas WHERE activa = 1 ORDER BY id').all();

  const cuentas = db
    .prepare(
      `SELECT id, mesa_id, personas, abierta_en
       FROM cuentas
       WHERE estado = 'abierta' AND mesa_id IS NOT NULL`
    )
    .all();

  const items = db
    .prepare(
      `SELECT ci.cuenta_id, ci.cantidad, ci.precio_unitario, ci.itbis_aplica
       FROM cuenta_items ci
       JOIN cuentas c ON c.id = ci.cuenta_id
       WHERE c.estado = 'abierta' AND c.mesa_id IS NOT NULL`
    )
    .all();

  // Agrupa los consumos por cuenta
  const itemsPorCuenta = {};
  for (const item of items) {
    (itemsPorCuenta[item.cuenta_id] ||= []).push(item);
  }

  const tasas = leerConfiguracion();

  const resultado = mesas.map((mesa) => {
    const cuenta = cuentas.find((c) => c.mesa_id === mesa.id);

    if (!cuenta) {
      return { ...mesa, estado: 'libre', cuenta: null };
    }

    const lineas = itemsPorCuenta[cuenta.id] || [];
    const totales = calcularTotales(lineas, { tasas });

    return {
      ...mesa,
      estado: 'ocupada',
      cuenta: {
        id: cuenta.id,
        personas: cuenta.personas,
        abierta_en: cuenta.abierta_en,
        num_items: lineas.reduce((suma, i) => suma + i.cantidad, 0),
        ...totales
      }
    };
  });

  res.json(resultado);
};

// POST /api/mesas
const crear = (req, res) => {
  const { error, datos } = validar(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const resultado = db
      .prepare('INSERT INTO mesas (nombre, capacidad) VALUES (@nombre, @capacidad)')
      .run(datos);
    res.status(201).json(obtenerMesa(resultado.lastInsertRowid));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Ya existe una mesa con ese nombre' });
    }
    throw err;
  }
};

// PUT /api/mesas/:id
const actualizar = (req, res) => {
  if (!obtenerMesa(req.params.id)) {
    return res.status(404).json({ error: 'Mesa no encontrada' });
  }

  const { error, datos } = validar(req.body);
  if (error) return res.status(400).json({ error });

  try {
    db.prepare('UPDATE mesas SET nombre = @nombre, capacidad = @capacidad WHERE id = @id').run({
      ...datos,
      id: req.params.id
    });
    res.json(obtenerMesa(req.params.id));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Ya existe una mesa con ese nombre' });
    }
    throw err;
  }
};

// DELETE /api/mesas/:id
// Si la mesa nunca se usó se borra; si tiene historial se desactiva
const eliminar = (req, res) => {
  const mesa = obtenerMesa(req.params.id);
  if (!mesa) {
    return res.status(404).json({ error: 'Mesa no encontrada' });
  }

  const abierta = db
    .prepare("SELECT id FROM cuentas WHERE mesa_id = ? AND estado = 'abierta'")
    .get(mesa.id);
  if (abierta) {
    return res.status(409).json({ error: 'No se puede eliminar: la mesa tiene una cuenta abierta' });
  }

  const usada = db.prepare('SELECT id FROM cuentas WHERE mesa_id = ? LIMIT 1').get(mesa.id);

  if (!usada) {
    db.prepare('DELETE FROM mesas WHERE id = ?').run(mesa.id);
  } else {
    // Se renombra para liberar el nombre y poder reutilizarlo
    db.prepare('UPDATE mesas SET activa = 0, nombre = ? WHERE id = ?').run(
      `${mesa.nombre} [baja ${mesa.id}]`,
      mesa.id
    );
  }

  res.json({ mensaje: 'Mesa eliminada' });
};

module.exports = { listar, crear, actualizar, eliminar };