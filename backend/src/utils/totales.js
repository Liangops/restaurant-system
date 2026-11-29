const db = require('../config/database');

const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Lee los porcentajes de la tabla configuracion (por defecto 18% y 10%)
const leerConfiguracion = () => {
  const config = {};
  db.prepare('SELECT clave, valor FROM configuracion')
    .all()
    .forEach((fila) => {
      config[fila.clave] = fila.valor;
    });

  return {
    itbis: Number(config.itbis_porcentaje || 18) / 100,
    propina: Number(config.propina_porcentaje || 10) / 100
  };
};

// Los precios de los productos NO incluyen ITBIS ni propina: se suman al final.
// items: [{ cantidad, precio_unitario, itbis_aplica }]
// opciones: { propina: false } para cuentas sin propina (por ejemplo, para llevar)
const calcularTotales = (items, opciones = {}) => {
  const tasas = opciones.tasas || leerConfiguracion();
  const conPropina = opciones.propina !== false;

  let subtotal = 0;
  let baseItbis = 0;

  for (const item of items) {
    const linea = item.cantidad * item.precio_unitario;
    subtotal += linea;
    if (item.itbis_aplica) baseItbis += linea;
  }

  subtotal = redondear(subtotal);
  const itbis = redondear(baseItbis * tasas.itbis);
  const propina = conPropina ? redondear(subtotal * tasas.propina) : 0;

  return {
    subtotal,
    itbis,
    propina,
    total: redondear(subtotal + itbis + propina)
  };
};

module.exports = { calcularTotales, leerConfiguracion, redondear };