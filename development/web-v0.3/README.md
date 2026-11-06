# Tensoria Web v0.3 — isolated user-interface preview

[Español](#español) | [English](#english)

## Español

Esta versión es un **prototipo de interfaz** que conserva íntegros los archivos de referencia **Web v0.2** y **macOS v0.36**. La rama `development/web-v0.3` contiene solamente cambios aislados en `development/web-v0.3/`.

### Mejoras implementadas
- Paleta de acciones con búsqueda y navegación por teclado: **Ctrl/⌘ + Mayús + P**.
- Acceso a ejecutar, guardar, añadir celdas, consultar comandos, métricas y herramientas desde la paleta.
- Panel lateral adaptable en pantallas pequeñas con botón de navegación y cierre accesible.
- Botón para ocultar el inspector en pantallas amplias y ampliar el espacio de cálculo.
- Barras de herramientas que se reorganizan al reducir el ancho.
- Etiquetas en español o inglés según el idioma elegido; otras traducciones siguen incompletas.
- Preferencia del sistema de reducir movimiento respetada.

- **Checkpoint 02:** buscador de celdas por número, nombre o código sin ejecutar cálculos. [Detalles](checkpoint-02.md).

- **Checkpoint 03:** explorador de resultados con búsqueda, acciones de copiar resultado/LaTeX y reutilización mediante los botones existentes. Evita reutilizar resultados desactualizados. [Detalles](checkpoint-03.md).

- **Checkpoint 04:** banco geométrico con accesos al inspector, Algebra Trail, biblioteca de métricas y siete comandos de verificación insertables sin ejecución automática. [Detalles](checkpoint-04.md).

- **Checkpoint 05:** centro de respaldo y recuperación con diagnóstico de celdas, estado local y acciones conservadoras delegadas a Web v0.2. [Detalles](checkpoint-05.md).

- **Checkpoint 04:** banco de herramientas científicas y plantillas de verificación geométrica. [Detalles](checkpoint-04.md).
- **Checkpoint 05:** panel conservador de respaldos, recuperación y estado de resultados. [Detalles](checkpoint-05.md).
- **Checkpoint 06:** pruebas de integración en Chromium y auditoría de integridad de la copia de Web v0.2. [Detalles](checkpoint-06.md).

### Iniciar la vista previa

Desde la raíz del repositorio:

```bash
node development/web-v0.3/preview.cjs
```

Abre **http://127.0.0.1:8766/**. Se requiere Node.js 18 o posterior y que el servidor local tenga acceso a ese puerto. Es posible seleccionar otro con `TENSOR_PORT=8767`. El comando genera una copia local ignorada por Git en `.preview/`, añade los archivos de interfaz y arranca el servidor **sin modificar `web/`**. Para cerrar usa Control+C.

**Importante:** la vista previa puede compartir datos locales con otras versiones si se utiliza el mismo origen (protocolo, host y puerto). Usa el puerto 8766 propuesto, exporta respaldos de tus worksheets y no la utilices como sustituto de la versión estable.

### Pruebas

```bash
node development/web-v0.3/test-ui-v03.cjs
node development/web-v0.3/test-cell-navigator.cjs
node development/web-v0.3/test-results.cjs
node development/web-v0.3/test-science.cjs
node development/web-v0.3/test-safety.cjs
node web/test-all.cjs
```

Las pruebas de los checkpoints verifican las herramientas y que los archivos matemáticos originales permanecen idénticos; la última ejecuta las regresiones de Web v0.2. GitHub Actions también ejecuta una prueba de interfaz con Chromium. **Faltan** pruebas visuales de Safari, Chrome, Firefox y pruebas completas en macOS/Windows/Linux, así como una comparación funcional exhaustiva con la interfaz de Mac. No se reclama una versión estable v0.3.

## English

This is an **isolated UI-only preview** layered on the existing **Web v0.2** baseline. The **macOS v0.36** source and both baseline applications remain unchanged.

Implemented: searchable action palette (Ctrl/⌘+Shift+P), keyboard navigation, responsive mobile sidebar, optional inspector hiding on wide screens, responsive toolbar layout and Spanish/English UI labels for new controls. Other interface languages remain incomplete.

Launch from repository root with `node development/web-v0.3/preview.cjs` and open **http://127.0.0.1:8766/**. Requires Node.js 18+. The build copies `web/` into a Git-ignored preview directory, then adds UI assets. It **never writes to baseline directories**. To use a different port, set `TENSOR_PORT`.

Tests: see [Checkpoint 06](checkpoint-06.md) for unit, baseline integrity and headless Chromium tests; also run `node web/test-all.cjs`. Real-browser, Xcode and cross-platform interface verification are still pending. Do not merge this prototype until the user approves and the full validation checklist is complete.

**Do not merge automatically into `main`.** Preserve approved reference versions.
