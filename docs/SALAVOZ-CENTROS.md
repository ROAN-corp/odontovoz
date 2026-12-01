# SalaVoz para un centro con muchos odontólogos independientes

Caso real (dic. 2026): un centro con ~30 consultorios dentro de un mismo edificio. El dueño del edificio (Gustavo) los alquila; cada odontólogo es independiente (su trabajo y su plata son suyos), pero **los pacientes entran por el centro**: la recepción los registra y los asigna a un odontólogo. Cada odontólogo atiende siempre en el **mismo consultorio** (N.º fijo).

## Lo que ya existe y se reutiliza
- Una cuenta (la del centro) con **profesionales** (`A.PROS`, hasta 40 en plan Empresa) y **usuarios del equipo** con puesto (`app33`, `app66`): Profesional, Secretaría, Administración, Dueño/a (socio/a). Un usuario Profesional queda atado a su profesional (`m.pro`) y solo ve su agenda.
- **Pacientes compartidos**: una sola ficha por paciente en la cuenta (modo Empresa).
- **Alquiler de consultorios/módulos** (`app65`, `app137`, `p.rent`, `rp:<id>`): lo que cada odontólogo le paga al centro.
- **Caja privada «blanda»** (`app110`, «Mi caja»: Visible/Privada/Solo yo). Falta la privacidad dura (`priv:<uid>`).
- **SalaVoz** (1.68): tótem, televisor, «Pasar paciente», voz, ficha. `A.CFG.sala.rooms[proId]` = el consultorio de cada profesional (hoy se carga uno por uno).

## Cómo encaja
1. Recepción agenda el turno **con el odontólogo** (o lo asigna al llegar). El turno ya trae el profesional → el profesional trae su consultorio fijo.
2. El paciente se anuncia en el tótem (DNI). Pasa a «Llegó». El odontólogo dueño de ese turno recibe el aviso por voz (solo el suyo; `A.myProId()`).
3. El televisor muestra «María P. · Consultorio 5». El odontólogo toca «Pasar» → «María P., pasá al Consultorio 5».
4. Un solo televisor (o uno por piso) sirve para todo el edificio: cada línea ya trae su consultorio.

## Dos formas de armarlo
- **A (recomendada): una cuenta del centro** con los 30 como profesionales/usuarios. Comparte pacientes y recepción; la privacidad se resuelve con permisos.
- **B: 30 cuentas independientes + el centro.** Privacidad total, pero no comparten pacientes ni agenda con la recepción y SalaVoz no podría cruzar cuentas. Hoy no está soportado.

## Qué es privado y qué es del centro (a confirmar con Gustavo)
| Dato | Centro / recepción | Cada odontólogo |
|---|---|---|
| Datos del paciente (nombre, DNI, teléfono, obra social) | Ve | Ve (de sus pacientes) |
| Agenda | Ve toda (para asignar) | Solo la suya |
| Historia clínica, odontograma, fotos | **No ve** | Solo lo que cargó él |
| Cobros, caja, liquidaciones | **No ve** | Solo los suyos (privacidad dura) |
| Alquiler que paga | Ve (acuerdo y pagos) | Ve el suyo |
| Número de consultorio | Lo define el centro | Fijo, el suyo |

Preguntas para Gustavo: ¿un odontólogo puede ver la historia clínica que cargó otro del mismo paciente? (recomendado: no, salvo que el paciente lo pida) · ¿la recepción cobra por los odontólogos o cada uno cobra lo suyo? · ¿quién paga OdontoVoz: el centro o cada uno?

## Lo que hay que desarrollar (orden sugerido)
1. **Carga en lote de los 30** (planilla: nombre, apellido, matrícula, consultorio, usuario/clave inicial): crea el profesional, su usuario Profesional atado a él y su N.º de consultorio. Hoy es de a uno.
2. **Consultorio como dato del profesional** (`pro.room`) en la ficha del profesional, en lugar de solo `A.CFG.sala.rooms`. Que SalaVoz lo lea de ahí.
3. **Privacidad dura por profesional** en el servidor (como `pf:<id>` en `perfil-profesional.sql`): notas, odontograma y fotos de cada paciente con autor; cobros y caja con `priv:<uid>`. Hoy un usuario Profesional ve lo que ve la cuenta salvo lo que se le oculta en pantalla: acá hay que hacerlo cumplir en `ov_key_ok` / `ov_pd_guard`.
4. **Recepción**: puesto Secretaría sin lo clínico ni la plata de los odontólogos (ya existe la base, `secretaria.sql`); botón «Registrar llegada sin turno» y «Asignar a un odontólogo» para el que llega sin turno.
5. **Tótem**: opción «No tengo turno / no encuentro mi turno» que avisa a recepción; y DNI repetidos (un paciente con dos turnos el mismo día con dos odontólogos: ya muestra los dos y elige).
6. **Pruebas** de privacidad (usuario Profesional A no puede leer ni escribir datos del Profesional B, ni por la API) en `tests/sql/probar.sh`.
7. Mejoras: WhatsApp «ya podés pasar», llegada por QR, tiempos de espera, un televisor por piso.

## Plan de prueba
Piloto con 2 o 3 consultorios (etapa 1 + usuarios + consultorio fijo), medir una semana, recién después carga de los 30 y privacidad dura completa.
