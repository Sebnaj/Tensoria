# Manual de Tensoria Web 0.50

> Si es tu primera vez, empieza por el [README rápido](README.md). Este documento amplía las instrucciones; los documentos históricos se conservan en el repositorio.

## Arquitectura y alcance

Tensoria Web utiliza JavaScript y SymEngine WebAssembly dentro de un Web Worker. El servidor Node sólo sirve archivos locales en `127.0.0.1`; no es un motor matemático remoto. Web 0.50 incorpora los mismos módulos matemáticos que el paquete de macOS 0.50, pero las interfaces de navegador y SwiftUI no son idénticas. Las verificaciones concretas no garantizan que todo cálculo simbólico complejo termine en un tiempo razonable.

## Escribir y ejecutar

Una hoja contiene celdas de cálculo y celdas Markdown. Cada celda de cálculo permite comandos en la sintaxis de Tensoria. Ejecuta una celda con **Run cell** o `⌘ Enter`/`Ctrl Enter`; **Run all** reconstruye la sesión desde arriba; **Run affected** intenta recalcular sólo celdas dependientes. Los errores en una celda detienen el proceso secuencial. Usa `restart()` cuando quieras volver a definir un espacio de coordenadas en la misma hoja.

```text
f := r^2 - 2*M*r;
diff(f,r);
factor(x^2-1);
```

Para Markdown, usa **+ Text** o convierte una celda con **Convert to Markdown**. Ejemplos: `**Texto en negritas**`, `$x$`, `$$g_{\mu\nu}$$`. Para volver a editar una celda ya renderizada, haz doble clic. Los botones de conversión son preferibles a un atajo que el navegador reserve.

## Métricas y geometría diferencial

`loadmetric(nombre)` carga una métrica predeterminada y su marco de coordenadas. Ejemplos: `minkowskicart`, `sphere2`, `schwarzschild`, `kerr`, `vaidya`, `flrwflat`, métricas LTB y modelos Szekeres (la lista de la interfaz es la fuente de verdad para el paquete instalado). Una métrica proporciona la geometría, **no garantiza** que un ansatz resuelva las ecuaciones de Einstein.

```text
loadmetric(sphere2);
christoffel(phi,theta,phi);
Ricci{^theta _theta};
scalar();
```

La convención detallada de curvatura y los índices se explican en [CURVATURE.md](CURVATURE.md) y [TENSORS.md](TENSORS.md). La sintaxis indexada utiliza coordenadas declaradas y varianza explícita; el índice numérico de algunas llamadas por componentes comienza en 1.

### Metric Studio

Abre **Popular metrics / Metric Studio** para ver métricas predeterminadas, previsualizar el elemento de línea `ds²`, modificar un clon de una métrica o crear una propia. La edición de matrices simétricas mantiene elementos transpuestos coordinados; exige dimensión 2–4 y expresiones válidas. Puedes agregar ecuaciones asociadas como texto de cálculo, por ejemplo:

```text
eqF := F(r) = 1-2*M/r;
```

Las ecuaciones asociadas no prueban automáticamente que la métrica cumpla una ecuación diferencial. No se deben sobrescribir nombres protegidos de métricas incorporadas; usa un nombre nuevo.

## Ecuaciones de campo y utilidades

Para el vacío se pueden extraer las ecuaciones independientes de Einstein usando:

```text
loadmetric(schwarzschild);
fieldequations(Einstein,0);
```

En Schwarzschild se espera una lista vacía `[]` si todas las componentes se simplifican a cero. El `0` indica el **lado derecho** de las ecuaciones, no un índice. Para fuentes tensoriales y constante de acoplamiento se dispone de `fieldequations(Einstein,T,kappa)` una vez definido el tensor `T`. Revisa el panel **Command reference** para el resto de funciones de ecuaciones y EDP.

## Paneles científicos

- **Objects:** muestra variables, funciones y tensores que la sesión ha registrado.
- **History:** enumera resultados completados y permite reutilizarlos en celdas nuevas.
- **Performance:** muestra tiempos de resultados disponibles; no infiere consumo de RAM que el motor no haya medido.
- **Scientific tools:** inspector y verificación de identidades; un residuo distinto de cero tras simplificar no siempre demuestra que dos expresiones sean inequivalentes bajo condiciones adicionales.

## Guardar, recuperar e intercambiar

La persistencia automática es local al navegador y al origen `http://127.0.0.1:8765`. Cambiar puerto, navegador, perfil, limpiar datos o abrir una pestaña privada puede ocultar los documentos anteriores. Para respaldos portables usa **Export .tw** (intercambio con macOS) o **Export JSON**, y guarda archivos en disco. La importación `.tw` preserva celdas Markdown, fuentes, resultados guardados y estado simbólico cuando es compatible. Los resultados que no se pueden respaldar con un estado simbólico válido deben tratarse como **históricos/desactualizados** hasta ejecutar **Run all**.

La compatibilidad bidireccional con la aplicación macOS depende de las versiones de ambos lados; antes de usarla para trabajo importante, haz una prueba de ida y vuelta con una copia del archivo.

## Cancelación y límites

**Stop** termina el Web Worker que está ejecutando el cálculo. La sesión puede recuperarse desde el último estado guardado; los resultados de un cálculo detenido no son resultados válidos. El usuario comprobó cancelación y recuperación al detener un cálculo pesado del escalar de Kerr, pero eso **no valida el cálculo completo de Kerr**, que matemáticamente debe anularse en vacío. Existen límites de tamaño para proteger de expansiones simbólicas excesivas; funciones generales de integración y factorización multivariante no están completamente implementadas.

## Mantenimiento local y pruebas

Inicia con `node server.cjs` desde la carpeta `web` o la distribución independiente. Para cerrar, pulsa **Ctrl+C** en Terminal. Si aparece `EADDRINUSE`, otro servidor utiliza el mismo puerto. Para verificar la distribución local, consulta [QA-050.md](QA-050.md). Las pruebas automatizadas del repositorio histórico están en `web/test-all.cjs`; algunas se diseñaron para versiones antiguas y no equivalen a una auditoría de toda Web 0.50.

## Lecturas detalladas

- [CURVATURE.md](CURVATURE.md): convenciones y pruebas de curvatura.
- [TENSORS.md](TENSORS.md): notación indexada y operaciones con tensores.
- [WORKFLOW.md](WORKFLOW.md): celdas, dependencias, historial y sesiones.
- [README-WEB-PARITY.md](README-WEB-PARITY.md): alcance de la convergencia con macOS.
