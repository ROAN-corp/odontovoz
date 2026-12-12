# OdontoLAB (nombre de trabajo): laboratorios dentales conectados con los odontólogos

Idea de Rodrigo (12/12/2026). Mismo patrón que SalaVoz y Centros: **otra cuenta, otra pantalla, enlazada con la app del odontólogo**. Esto es el diseño; todavía no hay código.

## 1. Qué es
- **Odontólogo** (app de siempre): en Laboratorio aparece una pestaña nueva, **«Buscar por zona»**: solapas por ciudad (Neuquén, Cipolletti, Roca, Allen…), ficha de cada laboratorio, botón **«Agregar a mis laboratorios»**. Desde la ficha del paciente: **«Enviar trabajo»** a ese laboratorio.
- **Laboratorio** (cuenta nueva, aplicación en `sitio/lab/` (PWA, `/lab/`; `lab.html` solo redirige), instalable como la de SalaVoz): bandeja con **solicitudes de odontólogos nuevos**, **trabajos nuevos / en proceso / listos**, clientes, perfil y precios, estadísticas.
- **ROAN** (panel `admin.html`): aprueba laboratorios, los marca «Verificado», maneja destacados y cobros.

Lo que ya existe y **no se rompe**: «Mis laboratorios» manual (`A.labDir()`, `app8`/`app9`) y los trabajos por paciente (`pd.labs`: laboratorio, práctica, costo, precio, abonó, estado). Un laboratorio que no está en la app sigue funcionando igual que hoy. El que está en la app suma «orden digital» arriba de lo mismo.

## 2. Recorrido completo
1. El laboratorio se registra (mail y contraseña) y carga: nombre comercial, mecánico responsable, ciudad y zonas que cubre, teléfono/WhatsApp, horarios, especialidades (prótesis fija, removible, cerámica, zirconio, implantes, ortodoncia, férulas, CAD/CAM), si **retira y entrega** (cadete), plazos habituales y, si quiere, su **lista de precios**. ROAN lo revisa y lo aprueba.
2. El odontólogo lo encuentra por ciudad (ordenado, ver §5), toca **Agregar** → al laboratorio le llega «Rodrigo Bobadilla quiere trabajar con vos» (nombre, matrícula, consultorio, ciudad). Lo **acepta** (o lo rechaza/bloquea).
3. En la ficha del paciente, **Enviar trabajo**: laboratorio, práctica (tomada de su lista de precios si la cargó), pieza(s), material, color/guía, fecha deseada, urgencia, indicaciones, **adjuntos** (escáner STL/PLY, fotos, radiografías, PDF). Se arma una **orden numerada** (OV-L-000123) con la firma electrónica del odontólogo (es su prescripción).
4. El laboratorio ve la orden, la **recibe**, y va cambiando el estado: *Recibido → En proceso → Prueba lista (para probar en boca) → Listo para retirar/enviado → Entregado*. Cada cambio avisa al odontólogo (aviso de la app + WhatsApp opcional).
5. En cada orden hay **mensajes y fotos** (chat corto) y un botón **«Pedir ajuste / rehacer»** con motivo (queda registrado).
6. Al entregarse, el odontólogo **confirma recepción** y puede **calificar** (1 a 5 + comentario opcional). Se carga solo el costo en el trabajo del paciente (lo que ya existe), y suma a «cuentas por pagar al laboratorio» en la caja.

## 3. Datos y privacidad (lo más delicado)
- Los datos de salud son **datos sensibles** (Ley 25.326): el laboratorio **no ve la historia clínica**. Solo recibe lo necesario para fabricar.
- **Identificación del paciente en la orden: lo elige el odontólogo**, por defecto **iniciales + edad** (ej.: «M. P., 54 años») y el número de orden. Nunca DNI, teléfono, dirección ni obra social. Si el laboratorio lo necesita (por ejemplo, para entregar), el odontólogo puede poner el nombre.
- Los archivos van a un bucket privado (como `ov-media`), con acceso solo para el odontólogo y el laboratorio de esa orden. **Se borran a los 90 días de entregado** (avisando), porque los escáneres pesan mucho; el odontólogo guarda en la historia lo que quiera conservar (la historia clínica se conserva 10 años, Ley 26.529 art. 18).
- La orden es **solo de agregar** (historial de eventos con fecha y hora del servidor, como la historia del centro): sirve de **trazabilidad** si hay un reclamo.
- Un odontólogo **solo ve sus órdenes**; un laboratorio, **solo las que le mandaron**. Ningún odontólogo ve a los clientes de otro.
- Revisar con el abogado (como lo de `docs/LEGAL-HC.md`): términos del laboratorio, trazabilidad del producto médico a medida (la prótesis dental es producto médico: pedir al laboratorio habilitación y responsable técnico), y que ROAN **no interviene en la calidad ni en el pago**: es un enlace.

## 4. Baches y zonas grises (y cómo los cerramos)
| Bache | Propuesta |
|---|---|
| Laboratorio falso o sin habilitación | Alta con **revisión de ROAN** (CUIT, habilitación provincial, responsable técnico) y sello **«Verificado»** solo si presenta la documentación. |
| Calificaciones falsas o de rivales | **Solo califica quien tuvo una orden entregada** con ese laboratorio. Una calificación por orden. ROAN puede quitar abusos. El laboratorio tiene **derecho a réplica**. |
| «Si pago, aparezco primero» confunde | Lo pago va arriba **marcado «Publicidad»** y con cupo (máx. 3 por ciudad). Debajo, el orden es por **mérito**, que **no se compra** (ver §5). |
| Odontólogo que ya tiene su laboratorio de siempre | Botón **«Invitar a mi laboratorio»** (link): el laboratorio se registra gratis, queda vinculado a ese odontólogo (plan gratis de hasta 3 odontólogos). Es el mejor canal de entrada. |
| Laboratorio que no quiere cargar nada | Se le puede mandar la orden por **WhatsApp/PDF** (la orden se genera igual y el odontólogo marca los estados a mano). Queda como hoy. |
| Un laboratorio con varias sucursales | Una cuenta con varias ciudades/zonas; aparece en cada una. |
| Trabajo mal hecho / discusión por plata | Historial de la orden + mensajes con fecha. ROAN **no arbitra**; lo dicen los términos. Reclamos repetidos bajan el puntaje. |
| El laboratorio cambia el precio | La orden **congela el precio** al momento de enviarse. |
| Archivos enormes | Límite por archivo (ej. 100 MB), compresión de fotos, borrado a los 90 días. Costo de almacenamiento a medir. |
| Plan del odontólogo vencido | Puede **seguir viendo y recibiendo** lo ya enviado; para mandar órdenes nuevas necesita su plan al día. |
| Laboratorio sin internet un día | Las órdenes quedan en la bandeja; el odontólogo ve «sin recibir» y puede avisar por WhatsApp con un toque. |

## 5. Orden de la lista y reputación
Orden en cada ciudad:
1. **Destacados** (pagos), marcados «Publicidad», máx. 3, rotan para que sea justo.
2. El resto por **puntaje de mérito** calculado por el servidor, no editable por nadie:
   - trabajos entregados a través de la app (últimos 12 meses),
   - odontólogos activos que trabajan con él,
   - **entregas en fecha** (%) y **tiempo medio**,
   - **% de rehacer** (cuanto menos, mejor),
   - calificación promedio (peso medio, para que no mande un solo comentario),
   - antigüedad en la app, y respuesta rápida a solicitudes.
- En la ficha se muestran **números simples y honestos**, sin inflar: «Trabaja con 14 odontólogos · 212 trabajos entregados por OdontoVoz · 93 % en fecha · ⭐ 4,7 (38)». Con pocos datos, se muestra «Nuevo» en lugar de un puntaje engañoso.
- Insignias: **Verificado** (documentación), **Recomendado** (mérito alto sostenido), **Nuevo**.

## 6. Cómo se cobra (propuesta, a definir con Rodrigo y Angel)
- **Odontólogo: gratis** (incluido en su plan; es lo que hace valiosa la lista).
- **Laboratorio**:
  - **Invitado por un odontólogo**: gratis (hasta 3 odontólogos, sin aparecer en el directorio).
  - **Suscripción «Laboratorio»** (aparece en el directorio, clientes y órdenes ilimitados, lista de precios, estadísticas): referencia **USD 15–25 por mes**, con **30 días de prueba** y los **primeros laboratorios de cada ciudad gratis** para sembrar.
  - **Destacado por ciudad**: plus mensual con cupo (referencia **USD 10–20 por ciudad**). Se ofrece a cualquier laboratorio de esa ciudad, hasta llenar el cupo.
- Precios en dólares, como el resto de los planes. Nada de comisión por trabajo (genera desconfianza y roces).

## 7. Cómo lo armamos (técnico, mismo patrón que Centros)
- **SQL** (`supabase/lab.sql`, lo corre el usuario a mano; se agrega a `tests/sql/orden.txt`):
  - `ov_lab` (perfil, ciudades, especialidades, estado, plan, destacado hasta, verificado),
  - `ov_lab_link` (odontólogo ↔ laboratorio: pendiente/aprobado/bloqueado),
  - `ov_lab_order` (la orden), `ov_lab_event` (historial **solo de agregar**, con trigger como `ov_center_hc`), `ov_lab_msg`, `ov_lab_file`, `ov_lab_rating`,
  - vista `ov_lab_stats` (los números de §5) y `ov_lab_directory` (lo que ve el odontólogo, sin datos privados).
  - Todo por **funciones `security definer`** y RLS, igual que SalaVoz/Centro. Archivos: bucket privado `ov-lab`.
- **Odontólogo**: módulo nuevo `src/appNNN.js` (pestañas «Mis laboratorios» / «Buscar por zona» dentro del Laboratorio de `app9`, «Enviar trabajo» en la ficha, avisos de estado). Se engancha con `pd.labs` (se suma `lid` y `ord`), sin cambiar lo manual.
- **Laboratorio**: `sitio/lab.html` (como `sala.html`/`centro.html`), con inicio de sesión propio, instalable, con avisos push (ya tenemos Web Push, `PUSH.md`).
- **Panel**: pestaña «Laboratorios» en `admin.html` (aprobar, verificar, destacar, cobrar).
- **Pruebas**: `tests/ui/lab.js` (directorio, vínculo, orden, estados, privacidad: el laboratorio no ve nada de otros ni de la historia).

## 8. Fases
1. **Fase 1 (lo primero que armo, lo probamos con 2 o 3 laboratorios reales)**: laboratorio registrado y aprobado, directorio por ciudad, vincular, enviar orden con adjuntos, estados, mensajes, avisos. Sin puntajes ni cobro.
2. **Fase 2**: reputación (estadísticas, calificaciones, «Verificado»/«Recomendado»), lista de precios que alimenta la orden, cuentas por pagar al laboratorio.
3. **Fase 3**: suscripción, destacados por ciudad y cobro desde el panel; invitación «Mi laboratorio».
4. **Fase 4**: pedir **cotización a varios laboratorios**, repetir trabajos, reportes para el laboratorio, pago dentro de la app (si hace falta).

## 9. Decisiones que necesitamos de Rodrigo y Angel
1. **Nombre** (OdontoLAB o el que elijan) y si el laboratorio entra desde `odontovoz.com.ar/lab/`.
2. **Qué ve el laboratorio del paciente** (propuesta: iniciales + edad por defecto, nombre solo si el odontólogo lo pone).
3. **Primeros laboratorios** para el piloto (Allen, Roca, Neuquén, Cipolletti) y cómo los contactan.
4. **Precios** de §6 (valores de referencia).
5. Pasar el diseño y los términos por el **abogado** antes de abrir al público.


## Decisión 12/12/2026: nadie entra gratis
- El laboratorio **siempre paga**: suscripción base de referencia **USD 15 por mes**; para salir primero en el directorio de su ciudad paga **publicidad aparte** (precio a definir). El estado «invitado» y el plan gratis de 3 odontólogos ya no existen.
- El laboratorio solo recibe órdenes y sale en el directorio con `status = activo` y el plan al día (`plan_until`) o `free` (solo ROAN y casos especiales). Se activa desde el panel con «Pagó: +1 mes y activar».
- Los administradores de ROAN que entran a `lab.html` con su cuenta de OdontoVoz crean su laboratorio de prueba ya activo y sin cargo, o ven la cuenta de muestra (`?demo=1`).
