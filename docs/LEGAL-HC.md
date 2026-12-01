# Historia clínica y consentimientos: marco legal y estado de OdontoVoz

**No es asesoramiento legal.** Es el resumen técnico para llevarle al abogado (en la lista de pendientes). Fecha: 2/12/2026.

## Normas que importan
- **Ley 26.529** (derechos del paciente, historia clínica y consentimiento informado, modificada por la Ley 26.742) y su **Decreto 1089/2012**: la historia clínica es un documento obligatorio, cronológico y completo, con cada actuación asentada con fecha y firma y sello del profesional; es **íntegra, única e inviolable**; el paciente es su titular y puede pedir copia; se conserva un mínimo de años (el plazo exacto lo confirma el abogado: nuestra nota decía 10). Si es digital, el sistema debe asegurar **integridad, autenticidad, inalterabilidad, perdurabilidad y recuperabilidad**; el decreto dice que la historia informatizada se adapte a la **Ley 25.506** (firma digital/electrónica).
- **Ley 25.326** (datos personales): los datos de salud son sensibles. Hace falta consentimiento libre, expreso e informado, seguridad, confidencialidad y, según el caso, inscribir la base en la AAIP (pendiente en CLAUDE.md).
- **Ley 27.706** (2023): informatización de historias clínicas (alcance a revisar).
- Normas provinciales y del Colegio Odontológico de cada lugar (ej.: la Ley 5669 de CABA pide firma digital del profesional).

## Qué cumple hoy la app
| Requisito | Estado |
|---|---|
| No se borra lo escrito | Las evoluciones escritas por una persona **no se borran: se anulan con motivo** (quedan ocultas, tachadas en el PDF, con quién y cuándo). Solo las notas automáticas se pueden borrar. (`app15`, `app56`) |
| Pacientes | Se **archivan**, no se borran (solo los de prueba). |
| Quién hizo cada cosa | Cada nota guarda el usuario (`who`) y el profesional; registro de auditoría por cuenta (`audit:`). |
| Inalterabilidad | **Nuevo (`app157`)**: cada evolución de un día anterior se sella con una huella SHA-256 con fecha; si cambia el texto, se marca «modificada». No es firma digital ni sello de tiempo de un tercero: es evidencia técnica de integridad. |
| Copia al paciente | PDF de la historia clínica (`A.acts.pdfHC`). |
| Consentimientos | Firma electrónica del paciente (Ley 25.506 art. 5) con consentimientos por tratamiento (`app136`). |
| Pantalla de sala de espera (SalaVoz) | **Nuevo**: el tótem pide aceptar los términos la primera vez (versión y fecha quedan en el servidor y en `pd.salaOk`); **se puede no aceptar y lo atienden igual**; solo se muestra nombre de pila e inicial. |

## Lo que decide el abogado
1. ¿Alcanza la **firma electrónica** o hace falta **firma digital** del profesional para la historia clínica en la provincia? (Mi recomendación técnica: mantenerla **opcional**: que cada odontólogo elija sumarla; hoy no está implementada.)
2. **Plazo de conservación** exacto y qué pasa si el paciente pide la baja de sus datos.
3. **Historia compartida del centro** (modo centro): quién es el depositario (el centro), contrato entre el centro y cada odontólogo, texto del consentimiento del paciente (el tótem ya trae el párrafo «Historia clínica compartida» si la cuenta lo activa con `cfg.hc`), y qué pasa con la historia cuando un odontólogo se va.
4. Texto final de los **términos del tótem** (v1: ver `sitio/sala.html`) y si basta con que el paciente toque «Leí y acepto».
5. **Registro de accesos** (quién consultó qué): hoy no se registran las lecturas, solo las modificaciones. Para el modo centro conviene sumarlo.
6. Inscripción de la base ante la **AAIP**, políticas de privacidad y de seguridad publicadas (`sitio/terminos.html`, `/seguridad/`).

## Sobre «que el paciente acepte y es su problema si no lo lee»
El consentimiento tiene que ser **informado**: no alcanza con que exista un texto largo. Por eso los términos del tótem son cortos y claros, dicen para qué se usan los datos, y **aceptar no es obligatorio** (si no acepta, lo atienden igual): un consentimiento forzado no es «libre» y no sirve.

## Próximos pasos técnicos (en este orden)
1. Registro de accesos a historias clínicas (lecturas) para el modo centro.
2. Sello de tiempo del servidor sobre las huellas (anclar la cadena en la base) para que la fecha no dependa del equipo.
3. Opción de firma digital del profesional (si el abogado la considera necesaria).
4. Texto de consentimiento de «historia clínica compartida» firmable en la ficha del paciente (al armar el modo centro).
