> **Development branch:** this folder now contains **Tensoria Web 0.51b DEV**. For installation, new commands and limitations read the [0.51b quick guide](README-051B-DEV.md). Earlier [0.51 notes](README-051-DEV.md) are preserved. The approved stable documentation below describes the 0.50 baseline.

# Tensoria Web 0.50 — inicio rápido

**Tensoria Web** permite trabajar con álgebra simbólica, tensores y geometría diferencial desde el navegador, en **macOS, Windows o Linux**. Los cálculos se realizan localmente con JavaScript y SymEngine WebAssembly; no hace falta crear una cuenta ni instalar Xcode.

> **Empieza aquí (2 minutos).** Para detalles matemáticos y funciones avanzadas consulta el [Manual completo](MANUAL.md). Para macOS nativo, ve a [Tensoria macOS 0.50](https://github.com/Sebnaj/Tensoria/blob/main/macos/README.md).

## 1. Instalar y abrir

1. Instala **Node.js** (versión LTS): <https://nodejs.org/>. Si `node --version` muestra un número, ya está instalado.
2. Descarga el **paquete completo de Tensoria Web 0.50** y descomprímelo. Mantén junta toda la carpeta: `dist/`, `server.cjs` y los lanzadores.
3. Arranca según tu sistema:
   - **macOS:** abre Terminal en la carpeta y ejecuta `bash Start-Tensor.command`.
   - **Windows:** haz doble clic en `Start-Tensoria-Windows.cmd`.
   - **Linux:** ejecuta `sh Start-Tensoria-Linux.sh`.
4. Si no se abre solo, visita **http://127.0.0.1:8765/**. Deja abierta la Terminal/ventana del servidor mientras uses Tensoria.

**¿Usas el código fuente de GitHub?** Desde la raíz del repositorio ejecuta `cd web && node server.cjs`. No uses `dist/index.html` directamente con `file://`: el motor necesita el servidor local.

## 2. Tu primer cálculo (30 segundos)

Pulsa **+ Add cell**, escribe y ejecuta con **Run cell** o **⌘ Enter** (en Windows/Linux, **Ctrl Enter**):

```text
loadmetric(sphere2);
scalar();
```

**Resultado esperado:** `2` (escalar de curvatura de la esfera unitaria). También puedes probar:

```text
loadmetric(minkowskicart);
fieldcomponents(Einstein);
```

Este segundo ejemplo produce una matriz de ceros. Ejecútalo **en una hoja nueva** o usa `restart()` antes de cambiar de sistema de coordenadas.

## 3. Lo más importante de la interfaz

- **New / hojas:** cada hoja mantiene sus propias definiciones y métricas.
- **Metric Studio / Popular metrics:** carga Kerr, FLRW, Schwarzschild y otros ejemplos; también permite crear métricas personalizadas y asociar ecuaciones.
- **+ Text:** crea una celda Markdown. Escribe `$x$` o `$$R_{\mu\nu}$$` para matemáticas. Doble clic para volver a editar.
- **Convert to Markdown / Calculation:** botón de la celda. Puedes configurar sus combinaciones en **Keyboard shortcuts**; algunas teclas están reservadas por Safari y otros navegadores.
- **Objects, History, Performance:** inspecciona objetos del motor, recupera resultados anteriores y ve los tiempos registrados.
- **Stop:** interrumpe un cálculo prolongado. Si detienes un cálculo, confirma que la hoja ha conservado sus resultados anteriores y continúa trabajando.

## 4. Guardar y transportar tu trabajo

Tensoria guarda hojas en **este navegador**, pero eso **no equivale a una copia de seguridad**. Utiliza **Save worksheet** y, al terminar, **Export .tw** o **Export JSON**. Guarda esos archivos fuera del navegador. Puedes importar `.tw` para intercambiar hojas con Tensoria macOS; si un estado simbólico antiguo no puede restaurarse, preservará el código y podrá requerir **Run all**.

## 5. Problemas frecuentes

| Síntoma | Solución rápida |
| --- | --- |
| `node: command not found` | Instala Node.js LTS y vuelve a abrir Terminal. |
| `EADDRINUSE` / puerto 8765 ocupado | Cierra el servidor anterior con **Ctrl+C**. |
| Página en blanco o archivos sin cargar | Inicia con `node server.cjs`; usa `http://127.0.0.1:8765/`, no `file://`. |
| Una métrica no se puede cargar | Abre una hoja nueva, o ejecuta `restart()` para cambiar de coordenadas. |
| Los atajos no responden en Safari | Reasígnalos en **Keyboard shortcuts** o usa los botones. |
| Cálculo de Kerr muy costoso | Usa **Stop**; operaciones simbólicas grandes pueden exceder los límites de memoria/expresiones. |
| Cambié de navegador y perdí mis hojas | Importa tu respaldo `.tw` o JSON. El almacenamiento de un navegador no se comparte con otro. |

## Leer más

- [Manual completo de Tensoria Web 0.50](MANUAL.md): sintaxis, tensores, métricas, ecuaciones, preferencias y límites.
- [Compatibilidad web ↔ macOS](README-WEB-PARITY.md): qué comparten las aplicaciones y qué no.
- [Referencias matemáticas](TENSORS.md) · [Curvatura](CURVATURE.md) · [Flujo de trabajo](WORKFLOW.md).
- [Pruebas y alcance de esta versión](QA-050.md).

**Estado:** versión de trabajo 0.50 validada en los casos descritos; no es un CAS general ni sustituye automáticamente Maple, Mathematica o xAct. No se exige conexión externa para calcular en local.
