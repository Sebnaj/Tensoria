# Tensoria 0.50 — correspondencia entre macOS y navegador

Las aplicaciones **macOS 0.50** y **Web 0.50** usan los mismos módulos matemáticos de la entrega 0.50, pero sus interfaces y mecanismos de ejecución son diferentes. Esta página evita confundir paridad de código con identidad completa de producto.

| Elemento | macOS 0.50 | Web 0.50 |
| --- | --- | --- |
| Álgebra simbólica, curvatura, tensores y ecuaciones de campo | Sí | Sí: mismos módulos matemáticos |
| Métricas Kerr/FLRW/LTB/Szekeres, etc. | Sí | Sí |
| Hojas y Markdown | SwiftUI/AppKit | Navegador; KaTeX/Markdown |
| Metric Studio | Herramientas nativas | Editor matricial y clonación de presets |
| History / Objects / Performance | Paneles nativos | Paneles web adaptados |
| Detener operaciones | Interrupción de proceso nativo | Terminación del Web Worker |
| `.tw` | Formato nativo | Importación/exportación compatible en esquema |
| Instalación | DMG macOS | Node.js + navegador local |

## Compatibilidad `.tw`

Ambas versiones escriben el esquema `formatVersion=1`, con celdas de cálculo o texto, fuentes y resultados guardados, además de una instantánea simbólica opcional. La web conserva los resultados históricos aunque no pueda restaurar la instantánea; se deberá ejecutar **Run all** cuando esto ocurra. Una prueba de ida y vuelta en las aplicaciones reales sigue siendo aconsejable: web ↔ macOS puede revelar diferencias de serialización o de la interfaz.

## Estado de las pruebas

- Se verificaron casos representativos de esfera y Minkowski y cargas de métricas complejas; los ensayos simbólicos no garantizan resultados para toda métrica general.
- Stop y la recuperación tras interrumpir un cálculo exigente de Kerr fueron comprobados por el usuario en Web 0.50.
- Persistencia e importación/exportación se ejercitaron en pruebas automáticas; el intercambio con macOS real debe comprobarse con una copia `.tw` antes de considerarlo definitivo.
- El renderizado `$x$` aislado funciona en Web; macOS conserva una limitación conocida para esa forma particular de Markdown.

## Limitaciones generales

El motor tiene protección contra explosión del tamaño de las expresiones, no implementa todas las funciones de Maple/xAct, y la existencia de una métrica no implica la solución de las ecuaciones de Einstein. Los paneles web y macOS no tienen paridad visual píxel a píxel. Las métricas de Performance representan los tiempos registrados, no consumo estimado de memoria.

[Inicio rápido Web](README.md) · [Manual Web](MANUAL.md) · [Guía Mac](../macos/README.md)
