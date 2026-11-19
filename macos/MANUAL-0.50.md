# Tensoria macOS 0.50 — manual de uso

> Para instalar y empezar en dos minutos, utiliza el [README rápido](README.md). Este manual es un complemento, no un requisito previo.

## Aplicación nativa y entorno

Tensoria macOS usa una interfaz SwiftUI/AppKit y un proceso local integrado que evalúa los módulos tensoriales y SymEngine WebAssembly. El instalador DMG de esta entrega se compiló para **Apple Silicon (arm64)**, con firma de prueba y sin notarización Apple. Instala arrastrando la app a Aplicaciones. El código de compilación está en [development/macos-v0.50](../development/macos-v0.50/README.md); las instrucciones históricas de versiones 0.35–0.36 siguen disponibles en el repositorio.

## Hojas, celdas y comandos

Cada hoja mantiene su propia sesión matemática. **Ejecuta celdas secuenciales en el orden apropiado**: una variable o métrica debe definirse antes de utilizarse. Crea otra hoja para cambiar de geometría; si reinicias la misma, ejecuta `restart()` y recarga la métrica. Un fallo de cálculo no debe entenderse como validación de la fórmula solicitada.

```text
loadmetric(sphere2);
christoffel(phi,theta,phi);
Ricci{^theta _theta};
scalar();
```

Resultados de referencia: `cos(theta)/sin(theta)`, `1` y `2` para las tres últimas expresiones, en la convención interna de Tensoria.

Las celdas Markdown admiten expresiones LaTeX, pero macOS 0.50 todavía puede no mostrar correctamente `$x$` cuando es la totalidad del contenido; el mismo símbolo dentro de una oración y la fórmula `$$x$$` sí se muestran.

## Geometría y curvatura

Con `loadmetric(...)` puedes explorar Minkowski, esfera, Schwarzschild, FLRW, Kerr, Vaidya, LTB y geometrías tipo Szekeres disponibles en la biblioteca. La convención de curvatura y la sintaxis de índices están explicadas en [CURVATURE.md](../web/CURVATURE.md) y [TENSORS.md](../web/TENSORS.md). Las componentes pueden requerir simplificación o exceder límites de complejidad para métricas con funciones arbitrarias.

### Metric Studio y ecuaciones asociadas

Permite definir matrices de componentes y declaraciones asociadas al modelo geométrico. **Definir una métrica** no equivale a imponer las ecuaciones de Einstein. Verifica las ecuaciones de campo o los residuos de tus modelos por separado.

```text
loadmetric(schwarzschild);
fieldequations(Einstein,0);
```

La segunda expresión evalúa las ecuaciones de vacío `G_{μν}=0` y devuelve `[]` cuando no quedan ecuaciones independientes sin satisfacer. Si necesitas fuentes usa la forma `fieldequations(Einstein,T,kappa)` con el tensor `T` declarado.

## Paneles y preferencias

La aplicación incluye herramientas de objetos, historial y rendimiento, controles de ejecución y atajos. Las preferencias de edición y presentación son específicas de macOS y no necesariamente idénticas a las del navegador. Revisa el panel de atajos disponible en la interfaz antes de asumir que una combinación está libre en tu sistema.

## Guardado `.tw` y compatibilidad web

Los documentos `.tw` incluyen fuentes y clases de celdas, resultados y, si está disponible, instantáneas del motor. Conserva respaldos externos antes de transferir documentos entre aplicaciones. Web 0.50 puede importar/exportar `.tw`, pero un estado simbólico antiguo o incompatible puede requerir **Run all**. Realiza primero una prueba cruzada con una copia del documento.

## Detener cálculos costosos

La curvatura de Kerr y otros cálculos de cuatro dimensiones pueden crecer considerablemente en complejidad. **Stop** permite interrumpirlos sin reclamar un resultado. Tras detener, comprueba el estado de la hoja antes de continuar; la validez física o matemática debe verificarse independientemente.

## Limitaciones y seguimiento

- No es una implementación completa de Maple, Mathematica, xAct ni de un solucionador general de EDP.
- La simplificación no decide automáticamente todas las identidades equivalentes bajo hipótesis especiales.
- El límite de tamaño de expresiones protege el motor de expansiones incontroladas; no todas las operaciones terminarán en tiempo razonable.
- macOS 0.50 conserva el defecto conocido de Markdown `$x$` aislado; la Web 0.50 lo representa.
- La compatibilidad `.tw` de ida y vuelta con apps reales debe validarse con copias antes de considerarse definitiva.

## Referencias avanzadas

[Web 0.50](../web/README.md) · [Referencia de tensores](../web/TENSORS.md) · [Curvatura](../web/CURVATURE.md) · [Guía de flujo](../web/WORKFLOW.md) · [Detalles de las versiones anteriores](README-v0.36.md)
