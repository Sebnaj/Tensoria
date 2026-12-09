# Tensoria 0.50

**Cálculo tensorial simbólico, geometría diferencial y relatividad general.** Tensoria tiene una aplicación nativa para macOS y otra que funciona en el navegador de macOS, Windows y Linux.

> **¿Es tu primera vez?** No necesitas leer el manual para empezar: elige tu versión e inicia con `loadmetric(sphere2); scalar();` → **2**.

| Versión | Para quién | Empezar ahora | Más detalles |
| --- | --- | --- | --- |
| **Tensoria macOS 0.50** | Usuarios de Mac Apple Silicon que prefieren una app nativa | [Instalación rápida (DMG)](macos/README.md) | [Manual macOS](macos/MANUAL-0.50.md) |
| **Tensoria Web 0.50** | macOS, Windows y Linux; navegador local con Node.js | [Instalación rápida web](web/README.md) | [Manual Web](web/MANUAL.md) |

## Descarga directa — versión estable 0.50

| Tu computadora | Descarga |
| --- | --- |
| Mac con Apple Silicon (serie M) | [**Descargar DMG**](https://github.com/Sebnaj/Tensoria/releases/download/v0.50/Tensoria-v0.50-macOS-arm64.dmg) |
| Windows, Linux o Mac Intel | [**Descargar ZIP Web**](https://github.com/Sebnaj/Tensoria/releases/download/v0.50/Tensoria-Web-v0.50.zip) |

[Release oficial y sumas SHA-256](https://github.com/Sebnaj/Tensoria/releases/tag/v0.50). No necesitas una cuenta de GitHub. La versión nativa se instala arrastrando Tensoria a Aplicaciones; la web requiere [Node.js LTS](https://nodejs.org/) y el lanzador incluido en el ZIP.

Las ramas 0.51 son experimentales; para el curso y el uso habitual descarga 0.50.

## Primer cálculo

Abre una hoja de cálculo científica y escribe:

```text
loadmetric(sphere2);
scalar();
```

**Resultado esperado:** `2`. Otra hoja puede cargar `minkowskicart` y ejecutar `fieldcomponents(Einstein)` para obtener el tensor de Einstein nulo.

## Qué puedes hacer

- Álgebra simbólica, tensores y manipulación de índices; símbolos de Christoffel, Riemann, Ricci, Einstein, Weyl e invariantes.
- Métricas predeterminadas (Minkowski, Schwarzschild, FLRW, Kerr, Vaidya, LTB, Szekeres, entre otras) y **Metric Studio** para personalizarlas.
- Ecuaciones de campo, verificaciones matemáticas y herramientas de geometría diferencial.
- Varias hojas independientes, celdas Markdown, historial, paneles de objetos y rendimiento.
- Guardado y exportación de documentos `.tw` para trabajar con distintas aplicaciones; haz respaldo externo antes de importar a otro sistema.
- **Stop** para cancelar un cálculo simbólico muy costoso.

## Descarga e instalación

**macOS:** el archivo DMG de la distribución 0.50 es para **Apple Silicon (arm64)**, no está notarizado y puede requerir **clic derecho → Abrir**. Descarga el DMG de la Release oficial enlazada arriba y sigue la [guía de instalación Mac](macos/README.md).

**Web:** instala [Node.js LTS](https://nodejs.org/), descarga el paquete completo de Web 0.50 o clona el repositorio, entra a `web` y ejecuta `node server.cjs`. Abre **http://127.0.0.1:8765/**. El motor matemático se ejecuta localmente en el navegador.

## Documentación sin complicaciones

- **Inicio rápido:** [Mac](macos/README.md) · [Web](web/README.md).
- **Manuales:** [macOS](macos/MANUAL-0.50.md) · [Web](web/MANUAL.md).
- **Comparación de versiones:** [paridad Web/macOS](web/README-WEB-PARITY.md).
- **Referencia avanzada:** [notación tensorial](web/TENSORS.md), [curvatura](web/CURVATURE.md) y [flujo de trabajo](web/WORKFLOW.md).

### Estado y límites

Las versiones actuales son **0.50**. Comparten módulos matemáticos, pero la interfaz nativa y la web no son idénticas. El motor tiene límites de complejidad y no reemplaza todas las funciones de CAS generales. El cálculo de Kerr puede ser exigente; la cancelación web se comprobó con Kerr, no su resultado completo. Una prueba real de intercambio `.tw` entre aplicaciones sigue siendo recomendable. En Mac está pendiente la representación de `$x$` aislado; en Web funciona.

[Read in English](README.en.md) · [Documentación en español](README.es.md)
