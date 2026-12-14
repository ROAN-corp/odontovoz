# Darchivio (Sensa) · plan de armado

Centro con ~30 consultorios; cada odontólogo es independiente (su cuenta, aranceles, caja) y los pacientes son del centro.

## Estructura
- **Sensa** = cuenta del centro (nadie la usa a diario; tiene el plan y el vínculo, habilitada con `centro` desde admin.html).
- **Fabián y Darchivio** = usuarios «Dueño/a (socio/a)» de Sensa (Menú › Usuarios del equipo). Administran el centro y ven la **Agenda del centro**.
- **Secretaria** = usuario «Secretaría» de Sensa: ve la Agenda del centro y da turnos.
- **Cada odontólogo** = su cuenta, vinculada con la invitación personal (Menú › Centro odontológico › invitar a todos de una vez: «nombre, consultorio»).

## Hecho (1.102.0)
Agenda del centro (ver todas las agendas, dar turnos). Requiere correr `supabase/centro-agenda.sql`.

## Falta
1. Mover/cancelar turnos desde el centro.
2. Importación del sistema viejo (pacientes → directorio del centro; historia anterior → historia compartida como «importada»; turnos futuros → cada odontólogo). Depende del archivo de muestra.
3. Arancel base del centro que cada odontólogo copia y edita.
4. Texto de consentimiento: el odontólogo acepta que el centro vea su agenda (frase al aceptar la invitación) y revisión legal.
