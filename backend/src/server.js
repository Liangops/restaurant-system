const app = require('./app');
require('./config/database'); // Inicializa la base de datos y crea las tablas

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});