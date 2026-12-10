# Cobros y cuenta del paciente
Cada paciente tiene su **cuenta**: lo que se le cargó (prestaciones), lo que pagó y el saldo. Todo cobro queda también en la **Caja**.

**Cómo entrar:** ficha del paciente › solapa **Cuenta**, o desde el turno › **Cobrar / ver cuenta**.

[[fig cuenta-paciente | Solapa «Cuenta» del paciente.]]

@1 **Saldo:** cuánto debe el paciente (en verde «cuenta al día» si no debe nada).
@2 **Prestado:** el total de las prácticas cargadas.
@3 **Cobrado:** el total que ya pagó.
@4 **Registrar cobro:** carga un pago del paciente (se explica abajo).
@5 **Cobrar antes de atender:** registra un pago **por adelantado**, antes de hacer la práctica (útil para particulares).
@6 **Agregar cargo:** suma una prestación a la cuenta sin pasar por el odontograma.
@7 **Descuento / ajuste:** aplica un descuento o corrige un importe. Queda registrado.
@8 **Estado de cuenta (PDF):** genera el resumen de la cuenta para entregárselo al paciente.
@9 **Recibo:** imprime el comprobante de un cobro.
@10 **Anular:** deshace un movimiento; no lo borra, deja un **contraasiento** y la historia queda íntegra.

La tabla de **Movimientos** muestra fecha, concepto, cargo, pago y saldo de cada línea.

> **Ojo:** los recibos de la app son **internos**. La factura electrónica se emite con ARCA (ex AFIP); esa integración no está incluida.

## Cómo registrar un cobro (paso a paso)
1. Entrá a la cuenta del paciente y tocá **Registrar cobro**.
2. Elegí **quién cobra**, el **importe** y el **medio de pago** (ver abajo).
3. Confirmá. El saldo baja, el cobro aparece en la **Caja › Hoy** y se puede imprimir el **Recibo**.

## ¿Quién cobra?
Al cobrar una práctica, primero se define **quién paga**, para que la plata vaya al lugar correcto:
- **Particular:** el paciente paga todo.
- **Obra social (cubierto):** la obra social paga la práctica; no se le cobra al paciente.
- **Coseguro:** la obra social cubre la práctica y el paciente paga una parte fija o porcentaje.
- **Diferencial:** el paciente paga lo que excede el arancel de la obra social.
- **Nada:** práctica sin cargo.

Las prácticas pueden ser **simples, compuestas o complejas** (varias en una misma visita).

## Cobrar desde la evolución
Mientras escribís la **nota de evolución** («Composite en pd 16 y 15», «op. pd 24(md)»), la app reconoce las prácticas del texto y arma el cobro. Al tocar **Agregar a la historia** aparece la ventana **«¿Quién cobra?»** con la lista de lo que anotaste:

- **Cobrar (casilla):** tildada, la práctica se cobra. **Destildada** significa «la hice pero no la cobro» (por ejemplo, la consulta): queda en la historia clínica y **tenés que escribir el motivo** para que lo lea la secretaría.
- **✕ Sacar:** quita de la lista una práctica **que no hiciste** (por ejemplo, si la app interpretó mal una pieza). **No pide motivo** y no queda anotada en ningún lado.
- **Cobra secretaría:** le llega a secretaría con lo que anotaste y ella decide cómo cobrarlo. **Lo cobro yo:** elegís vos cómo se cobra.
- **Corregir prácticas antes de mandar:** abre «Prácticas de hoy», donde podés cambiar el importe, aclarar, sacar una práctica con **✕ Sacar** o sumar otra desde **«+ Agregar otra práctica…»** (un desplegable con todo tu listado de prácticas).
- **Solo guardar en la historia, sin cobrar:** deja la nota sin cargar nada a la cuenta.

> **Tip:** si ves una pieza que no escribiste, tocá **✕ Sacar** en esa fila antes de enviar. Para no equivocarte, escribí cada pieza con su cara: «composite pd 16(o) y 15(o)».

## Medios de pago y recargos
Antes de empezar a cobrar conviene configurar los recargos. Entrá a **Ajustes › Medios de pago y recargos**.

[[fig medios-pago | Ventana «Medios de pago y recargos».]]

@1 **Usar valores preestablecidos:** carga porcentajes de referencia (cuotas de tarjeta, comisión máxima legal para crédito en un pago); después los cambiás como quieras.
@2 **Efectivo, Transferencia, Débito:** para cada medio, escribís un **recargo o descuento** en porcentaje (por ejemplo, −10 si querés hacer un descuento por pagar en efectivo).
@3 **Crédito:** tildá **Se paga en cuotas** y completá el porcentaje de recargo para **1, 2, 3, 6, 9, 12, 18 o 24 cuotas**. Si dejás una vacía, se usa la de menos cuotas que tenga valor.
@4 **Guardar.**

Queda fijo para todo el consultorio: la secretaría no tiene que acordarse ni hacer cuentas. Si en un cobro se cambia, la app pide el motivo.

Se puede **cobrar con varios medios a la vez** (parte en efectivo y parte con tarjeta).

## Cobrar antes de atender
Podés configurar que la app te recuerde cobrar **antes** de empezar la atención.

## Cobrar deuda
Los pacientes con saldo aparecen en **Caja › Te deben** y en **Para cobrar** del Inicio. Desde ahí les mandás un recordatorio por WhatsApp o abrís su cuenta para cobrar.

## Correcciones
Un cobro cargado **no se borra**: se **anula** o se hace un **ajuste**. Con el puesto de **Secretaría** las correcciones se hacen siempre como ajuste, y quedan registradas.

## Problemas frecuentes
- **«Cobré pero el paciente sigue debiendo»:** revisá que el cobro se haya cargado al mismo paciente y por el importe correcto.
- **«Me equivoqué de medio de pago»:** anulá el cobro y volvé a cargarlo.
- **«Importes con centavos»:** todos los importes admiten centavos.

[[indice]]
