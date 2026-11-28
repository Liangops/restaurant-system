const db = require('../config/database');

// GET /api/categorias
const listar = (req, res) => {
  const categorias = db.prepare('SELECT * FROM categorias ORDER BY nombre').all();
  res.json(categorias);
};

// GET /api/categorias/:id
const obtener = (req, res) => {
  const categoria = db.prepare('SELECT * FROM categorias WHERE id = ?').get(req.params.id);
  if (!categoria) {
    return res.status(404).json({ error: 'Categoría no encontrada' });
  }
  res.json(categoria);
};

// POST /api/categorias
const crear = (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) {
    return res.status(400).json({ error: 'El nombre es obligatorio' });
  }

  try {
    const resultado = db.prepare('INSERT INTO categorias (nombre) VALUES (?)').run(nombre);
    const categoria = db.prepare('SELECT * FROM categorias WHERE id = ?').get(resultado.lastInsertRowid);
    res.status(201).json(categoria);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Ya existe una categoría con ese nombre' });
    }
    throw err;
  }
};

// PUT /api/categorias/:id
const actualizar = (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) {
    return res.status(400).json({ error: 'El nombre es obligatorio' });
  }

  try {
    const resultado = db.prepare('UPDATE categorias SET nombre = ? WHERE id = ?').run(nombre, req.params.id);
    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Categoría no encontrada' });
    }
    const categoria = db.prepare('SELECT * FROM categorias WHERE id = ?').get(req.params.id);
    res.json(categoria);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Ya existe una categoría con ese nombre' });
    }
    throw err;
  }
};

// DELETE /api/categorias/:id
const eliminar = (req, res) => {
  const enUso = db.prepare('SELECT COUNT(*) AS total FROM productos WHERE categoria_id = ?').get(req.params.id);
  if (enUso.total > 0) {
    return res.status(409).json({ error: 'No se puede eliminar: la categoría tiene productos asociados' });
  }

  const resultado = db.prepare('DELETE FROM categorias WHERE id = ?').run(req.params.id);
  if (resultado.changes === 0) {
    return res.status(404).json({ error: 'Categoría no encontrada' });
  }
  res.json({ mensaje: 'Categoría eliminada' });
};

module.exports = { listar, obtener, crear, actualizar, eliminar };