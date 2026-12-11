/* Otras funciones: stock de insumos. */
const { seg } = require('./lib');
module.exports = {
  titulo: 'El stock de insumos', subtitulo: 'Qué tenés, qué se gastó y qué comprar',
  cierre: 'Nunca más sin insumos', cierreSub: 'Stock con pedido a tu proveedor',
  posterEn: 6,
  segmentos: [
    seg('El stock te ayuda a no quedarte sin materiales justo cuando los necesitás. Está en el menú, en Stock de insumos.', "App.acts.stkOpen()", ['Mi stock']),
    seg('En Mi stock ves lo que tenés, con la cantidad y un aviso cuando queda poco. Con los botones más y menos, ajustás rápido.', null, ['Mi stock'], { muestra: 'Mi stock: cantidades y aviso cuando queda poco. Con − y + ajustás rápido.' }),
    seg('En Comprar stock ves el catálogo de tu proveedor con los precios, armás el pedido, y lo mandás por WhatsApp.', null, ['Comprar stock']),
    seg('Y en Consumo por práctica la aplicación descuenta sola los materiales que usás en cada tratamiento. Así tu stock está siempre al día, sin que hagas nada.', null, ['Movimientos', 'Consumo por práctica'])
  ]
};
