const express = require('express');
const cors = require('cors');

const categoriasRoutes = require('./routes/categorias.routes');
const productosRoutes = require('./routes/productos.routes');
const inventarioRoutes = require('./routes/inventario.routes');
const mesasRoutes = require('./routes/mesas.routes');
const cuentasRoutes = require('./routes/cuentas.routes');
const facturasRoutes = require('./routes/facturas.routes');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Ruta de prueba
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'API del sistema de restaurante funcionando',
    timestamp: new Date().toISOString()
  });
});

// Rutas de módulos
app.use('/api/categorias', categoriasRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/mesas', mesasRoutes);
app.use('/api/cuentas', cuentasRoutes);
app.use('/api/facturas', facturasRoutes);

// Ruta no encontrada
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

module.exports = app;