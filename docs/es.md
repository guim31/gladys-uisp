# UISP

Lleva su red **Ubiquiti UISP** a Gladys: cada router, switch, radio airMAX o airFiber y ONU de fibra que
gestiona UISP, si están en línea, su estado de salud, los cortes en curso y una orden de reinicio para
sus escenas.

Sin relación con Ubiquiti. **Desarrollada sin el hardware: se agradecen sus comentarios** — la
integración se prueba contra un servidor UISP 3.1 real, pero que no gestiona ningún equipo: los valores
de los equipos vienen de un servidor simulado construido según los esquemas de la API de UISP.

## Vista general

- **Equipos UISP**: un dispositivo Gladys por equipo gestionado por UISP: en línea, uso de CPU y de
  memoria, tiempo de actividad, versión del firmware, la temperatura cuando UISP la da, la señal de una
  radio y el caudal recibido y enviado de su puerto WAN (o de su interfaz de radio).
- **Resumen UISP**: un dispositivo con los equipos en línea y fuera de línea y los cortes en curso en los
  sitios supervisados.
- **Disparadores de escena**: un equipo UISP pasa a fuera de línea, un equipo UISP vuelve a estar en
  línea (con la duración de su ausencia).
- **Orden** (desactivada por defecto): reiniciar un equipo UISP.
- **Widget del panel**: equipos en línea y fuera de línea, cortes y la lista de los equipos caídos.

Trabaja a nivel de **controlador**: todos los equipos de todos los sitios de una vez, con los cortes que
registra UISP. Para hablar directamente con una radio airMAX sin UISP (estado del enlace, velocidades,
ruido, distancia), utilice mejor la integración **gladys-airos**; ambas pueden convivir.

## Requisitos previos

- Un servidor **UISP** (autoalojado, la instalación Docker de Ubiquiti o la UISP Console) o **UISP
  Cloud**, accesible desde Gladys.
- Un **token de API**: en UISP, abra **Settings → Users → API tokens**, cree un token y cópielo. Basta un
  token de solo lectura; la orden de reinicio requiere un token con acceso de escritura.

## Configuración

| Campo                                  | Qué introducir                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Dirección de UISP                      | La dirección con la que abre UISP, p. ej. `https://uisp.example.com` (puerto si no es 443).      |
| Token de API                           | El token creado en UISP.                                                                         |
| Sitios supervisados                    | Nombres o identificadores, separados por comas. Vacío: todos. Un sitio cliente sigue a su padre. |
| Aceptar un certificado autofirmado     | Un UISP autoalojado suele tener un certificado autofirmado: actívelo solo para su servidor.      |
| Intervalo de actualización             | De 1 a 10 minutos. Una actualización cuesta tres peticiones a UISP, sea cual sea el parque.      |
| Permitir los reinicios                 | Desactivado por defecto.                                                                         |
| Idioma de los nombres de las funciones | Se fija al añadir un dispositivo a Gladys; también se usa para los mensajes.                     |

Después use **Probar la conexión**: indica la versión de UISP, el número de equipos supervisados, fuera
de línea y los cortes en curso — o el motivo del fallo.

## Dispositivos

Abra la pestaña **Descubrimiento** de la integración y añada los dispositivos que desea seguir.

| Función                | Unidad | Notas                                                              |
| ---------------------- | ------ | ------------------------------------------------------------------ |
| En línea               | sí/no  | Estado UISP «active».                                              |
| Uso de CPU             | %      |                                                                    |
| Uso de memoria         | %      |                                                                    |
| Tiempo de actividad    | horas  |                                                                    |
| Temperatura            | °C     | Solo cuando UISP la da para el equipo.                             |
| Señal (dBm)            | dBm    | Solo radios (airMAX, airFiber...).                                 |
| Caudal recibido        | Mbit/s | Puerto WAN de un router; interfaz de radio de una radio en puente. |
| Caudal enviado         | Mbit/s | La misma interfaz.                                                 |
| Versión del firmware   | texto  |                                                                    |
| Equipos en línea       | número | Dispositivo de resumen, solo sitios supervisados.                  |
| Equipos fuera de línea | número | Dispositivo de resumen; un equipo pendiente de adopción no cuenta. |
| Cortes en curso        | número | Dispositivo de resumen, tal como UISP los registra.                |

Cuando un equipo está fuera de línea, solo cambia «En línea»: UISP conserva los últimos valores de un
equipo fuera de línea, que no se publican como nuevas medidas.

## Widget

El widget **Red UISP** muestra los equipos en línea y fuera de línea, los cortes en curso y la lista de
los equipos caídos, con el nombre que usted les dio en Gladys. Un ajuste oculta esa lista.

## Disparadores de escena

- **Equipo UISP fuera de línea**: cualquier equipo de los sitios supervisados, añadido a Gladys o no.
  Variables: nombre del equipo, modelo, sitio, dirección MAC.
- **Equipo UISP de nuevo en línea**: las mismas variables, más los minutos fuera de línea.

Ambos pueden limitarse a un equipo. Solo se disparan con un cambio: un reinicio de Gladys, de la
integración o de UISP nunca los dispara.

## Órdenes

**Reiniciar un equipo UISP**, un botón de la página de la integración y una acción de escena.
Desactivada por defecto: active «Permitir los reinicios» y conceda al token acceso de escritura. Un
reinicio corta la red detrás del equipo durante unos minutos: reiniciar el router o la radio por los que
Gladys llega a UISP también desconecta Gladys.

## Ejemplos de escenas

- Cuando un equipo UISP pase a fuera de línea, enviar un mensaje: «{{device_name}} ({{site}}) está fuera
  de línea».
- Cuando los «Cortes en curso» del resumen superen 0, avisar a la casa.
- Cada lunes a las 4 h, reiniciar una radio que lo necesite.

## Solución de problemas

| Mensaje                           | Qué hacer                                                                                                |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Token de API rechazado            | Compruebe el token; cree uno nuevo si se eliminó o caducó.                                               |
| Certificado rechazado             | Active «Aceptar un certificado autofirmado» o dé a UISP un certificado reconocido.                       |
| No responde como un servidor UISP | Compruebe la dirección: la que usa para abrir UISP, sin `/nms`.                                          |
| Sin respuesta                     | Compruebe la dirección y el puerto, y que Gladys llega al servidor UISP.                                 |
| El token no tiene este permiso    | El reinicio requiere un token con acceso de escritura.                                                   |
| Ningún equipo en los sitios       | Compruebe los sitios supervisados: nombres o identificadores como los muestra UISP, separados por comas. |

## Límites

- **Desarrollada sin el hardware**: probada contra un UISP 3.1.73 real sin equipos y un servidor
  simulado para los valores de los equipos. Se agradecen sus comentarios en el foro.
- El caudal es el de una sola interfaz (WAN, si no radio): un switch no tiene.
- UISP Cloud debería funcionar como un UISP autoalojado (misma API), sin probar.
- Los datos vienen de UISP: un equipo que UISP ve con retraso también llega con retraso a Gladys.
