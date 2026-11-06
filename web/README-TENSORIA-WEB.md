# Tensoria Web — primer puente multiplataforma (preview)

Esta entrega recupera el **TensorWorksheet Web v0.9** original y lo presenta como base inicial de Tensoria Web para **Windows, Linux y macOS**. **No es todavía v1.0 estable ni es equivalente a Tensoria macOS v0.36.**

## Cómo abrirlo

- **Windows**: instalar Node.js; hacer doble clic en `Start-Tensoria-Windows.cmd`; abrir `http://127.0.0.1:8765/`.
- **Linux**: instalar Node.js; ejecutar `./Start-Tensoria-Linux.sh` (o `node server.cjs`); abrir `http://127.0.0.1:8765/`.
- **macOS**: `node server.cjs` desde la carpeta extraída.

El servidor escucha **solo en 127.0.0.1**; no se publica en Internet. Las operaciones matemáticas ocurren dentro del navegador (worker y WASM), sin un servicio externo. El usuario debe **Export** para mantener copias de respaldo independientes del navegador. El selector de fondo verde (predeterminado), crema y blanco se guarda solo en el navegador.

## Qué funciona en esta base

Hojas múltiples, sesiones JSON y almacenamiento local, cálculo por componentes (incluidos Riemann, Ricci, Einstein, Weyl y Kretschmann), métricas predefinidas y personalizadas, dependencias y Run affected, atajos adaptados a Control en Windows/Linux, botón Stop que reinicia el worker, tipografía KaTeX local y temas de fondo.

## Qué NO se debe asumir todavía

**No incluye automáticamente los comandos ni las mejoras de Tensoria macOS v0.36:** `assume`, `savemetric()` del worksheet, `geodesics()`, `liederivative()`, `checkkilling()`, `riccisquared()`, `weylsquared()`, etc. La migración de esos comandos requiere converger el motor JS, revisar almacenamiento y probar compatibilidad de resultados. Tampoco garantiza importación directa de archivos macOS `.tw`: la base web usa sesiones JSON.

## Camino a la primera web estable

1. Adaptar un **motor JS compartido** a partir del código v0.36 y quitar diferencias entre los intérpretes web/nativo.
2. Unificar esquema de worksheets y diseñar importación/exportación compatible entre macOS y web; preservar conversión con pruebas.
3. Reprobar `Execute All` secuencial, stop/cancelación real, límites de tamaño, validación de métricas y errores de foco.
4. Portar Help 2.0, ajustes, idioma ES/EN/FR/HI (traducción FR/HI requiere revisión), y acciones sobre resultados.
5. Ejecutar geometrías de referencia y pruebas de UI en Chrome/Firefox/Edge tanto en Windows como Linux; perfilar memoria y rendimientos.
6. Solo después marcar **Tensoria Web 1.0** como estable.

## Pruebas

`node test-all.cjs` prueba el motor y el servidor local. No equivale a pruebas manuales en navegadores Windows/Linux.

Licencias originales en `LICENSE` y en `dist/vendor`. Esta entrega conserva las dependencias originales y sus avisos.
