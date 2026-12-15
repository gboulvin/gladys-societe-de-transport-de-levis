# Société de transport de Lévis

Próximas salidas de autobús de la red de Lévis (STLévis), a partir de su horario público.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Société de transport de Lévis** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Número de parada**: el número del poste de la parada, varios separados por comas (10 como máximo);
- **Rutas a conservar** (opcional): solo se muestran estos números de ruta;
- **Plazo de aviso**: el activador _Autobús próximo_ se dispara cuando un autobús pasa dentro de estos minutos;
- **Intervalo de actualización**: con qué frecuencia se recalculan las salidas (mínimo un minuto).

El botón **Probar el horario** descarga el horario y comprueba que cada parada existe. No hace falta cuenta ni clave de API; la integración usa la nube (el horario público de STLévis) y está pensada para la red de Lévis, en Canadá.

## Uso

Cada parada se convierte en un dispositivo con dos sensores: minutos hasta la **próxima** salida y la **siguiente**. Añádalos a sus paneles y escenas.

**Límites:** STLévis solo publica el horario previsto, no las posiciones en tiempo real. Las horas son por tanto teóricas y los retrasos no se muestran. Si no hay ninguna salida prevista en las próximas 24 horas, los sensores conservan su último valor.

## Escenas y paneles

- **Activador _Autobús próximo_**: se dispara una vez por autobús cuando pasa dentro del plazo de aviso. Filtros opcionales: número de parada y ruta. Variables: `stop_code`, `stop_name`, `route`, `headsign`, `minutes`, `departure_time`.
- **Acción _Buscar el próximo autobús_**: busca el próximo autobús previsto en una parada (por defecto la primera configurada), opcionalmente en una ruta. Salidas: `found`, `route`, `headsign`, `minutes`, `departure_time`.
- **Widget _Próximos autobuses_**: las cinco próximas salidas de una parada, con un botón para recargar el horario. Su ajuste _Número de parada_ es opcional.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-societe-de-transport-de-levis/issues).
