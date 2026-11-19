# Tensoria macOS 0.50 — inicio rápido

**Tensoria** es una aplicación nativa de macOS para trabajar con álgebra simbólica, tensores, geometría diferencial y relatividad general usando hojas de cálculo científicas.

> **Empieza aquí (2 minutos)** y consulta el [manual de macOS](MANUAL-0.50.md) sólo cuando necesites operaciones avanzadas. Para usar Tensoria en Windows/Linux/macOS mediante navegador, visita [Web 0.50](../web/README.md).

## 1. Instalar con DMG (recomendado)

1. Obtén el **DMG de Tensoria macOS 0.50 para Apple Silicon (arm64)** del artefacto de la compilación correspondiente, si continúa disponible, o del paquete de distribución entregado.
2. Ábrelo y arrastra **Tensoria.app** a **Aplicaciones**.
3. Abre **Tensoria** desde Aplicaciones. Si macOS advierte que el desarrollador no está identificado, utiliza **clic derecho → Abrir** y confirma si reconoces el origen. El DMG de esta entrega tiene firma de prueba y **no está notarizado**.

No necesitas Xcode para usar el DMG. La aplicación empaqueta su ejecución; para compilar el código fuente de esta rama sí necesitas Xcode. **Esta entrega corresponde a Apple Silicon**, no a un instalador universal Intel.

## 2. Primer cálculo

En una hoja nueva escribe y ejecuta:

```text
loadmetric(sphere2);
scalar();
```

El resultado debe ser `2` para la esfera unitaria. Otro ejemplo sencillo es:

```text
loadmetric(minkowskicart);
fieldcomponents(Einstein);
```

En una **hoja nueva** se espera una matriz de ceros. Si cambias de métricas con coordenadas distintas dentro de una misma hoja, ejecuta `restart()` o crea una hoja separada.

## 3. Trabajo habitual

- Usa **⌘ Enter** para ejecutar la celda activa y los botones de la aplicación para ejecutar varias celdas.
- Crea **varias hojas** para trabajar con geometrías distintas sin mezclar las definiciones.
- Desde la biblioteca de métricas puedes cargar Schwarzschild, FLRW, Kerr y otras geometrías; Metric Studio permite crear presets y ecuaciones asociadas.
- Usa **Markdown** para escribir explicaciones y fórmulas con LaTeX; los atajos disponibles aparecen en la sección de Keyboard shortcuts. Nota: el `$x$` aislado es una limitación conocida del renderizador macOS 0.50; `Texto $x$` y `$$x$$` funcionan.
- Los paneles científicos facilitan la inspección de objetos, historial y tiempos de ejecución.
- Usa **Stop** si un cálculo es demasiado costoso. No interpretes un cálculo detenido como un resultado matemático obtenido.

## 4. Guardar y compartir

Guarda tu hoja como archivo **`.tw`** desde los controles de archivo de Tensoria. Ese formato conserva celdas, código y la información simbólica disponible. Haz copias de seguridad de tus `.tw` en otra carpeta o unidad. Es posible intercambiarlos con **Tensoria Web 0.50**; antes de utilizar esta compatibilidad para trabajo importante, prueba una ida y vuelta con una copia.

## 5. Errores frecuentes

| Síntoma | Qué hacer |
| --- | --- |
| macOS bloquea la primera apertura | Clic derecho en Tensoria.app → **Abrir** (sólo si confías en el archivo). |
| Cambio de métrica falla | Abre otra hoja o ejecuta `restart()` antes de definir nuevas coordenadas. |
| `$x$` aislado no se muestra | Usa `Texto $x$` o `$$x$$`. Es un pendiente conocido de macOS 0.50. |
| Kerr tarda o agota límites simbólicos | Detén con **Stop** y evalúa componentes o simplificaciones parciales. |
| Reinstalación y documentos previos | Conserva tus `.tw` antes de reemplazar la aplicación. |

## Leer más

- [Manual de macOS 0.50](MANUAL-0.50.md): interfaz, métricas, ecuaciones, guardado y límites.
- [Manual de cálculo tensorial](../web/TENSORS.md) · [Curvatura](../web/CURVATURE.md).
- [Diferencias frente a Web 0.50](../web/README-WEB-PARITY.md).
- [Código fuente de la distribución macOS 0.50](../development/macos-v0.50/README.md).
