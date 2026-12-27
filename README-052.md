# Tensoria 0.52 experimental · Geometría racional

Rama development/geometry-v0.52-exact. El README general y los instaladores públicos siguen correspondiendo a las versiones anteriores. El módulo compartido web/dist/exact-052.js está escrito en JavaScript con BigInt. No requiere Python para ejecutar la app.

## Probar Kerr

En una hoja nueva, ejecutar una instrucción por celda.

```text
loadmetric(kerr);
RicciScalar();
ricci(1,1);
riemann(1,2,1,2);
Ricci{_i _j};
Riemann{_i _j _k _l};
```

En el orden t,r,theta,phi, ricci(1,1) es R_tt y riemann(1,2,1,2) es R^t_{rtr}. Kerr da Ricci nulo y escalar cero. El Riemann covariante tiene 80 componentes genéricamente no nulas. Para probar otra métrica con coordenadas diferentes, abrir otra hoja.

## Iniciar

Desde la raíz del repositorio, con Node.js disponible, ejecutar `node web/server.cjs` y abrir http://127.0.0.1:8765/. En macOS, `node development/geometry-v0.52/build.cjs` genera el proyecto de Xcode en development/geometry-v0.52/.preview/Tensoria.xcodeproj. Abrirlo y ejecutar Run. Se conserva el identificador de la rama experimental 0.51m. Guardar una copia de las hojas antes de probar. El actualizador y los rótulos heredados no distribuyen esta versión. No hay instalador 0.52 en esta rama.

## Alcance

Se intenta una carta local x=cos(theta) en cuatro dimensiones con coordenadas en orden temporal, radial, polar y azimutal. Se admiten funciones racionales de r y cos(theta), potencias pares de sin(theta), parámetros constantes y bloque cruzado temporal-azimutal. Otras funciones, dependencias explícitas no sustituidas, métricas diagonales o cálculos fuera del presupuesto vuelven al motor general. La transformación requiere sin(theta) distinto de cero y la métrica debe ser regular en la carta. Las cancelaciones no extienden el dominio original. Para Kerr se excluyen Sigma=0 y Delta=0. Los cálculos no presuponen las ecuaciones de vacío.

Se calculan símbolos de primera especie, 21 entradas del Riemann covariante por simetrías, contracciones y regreso tensorial a la base original. Las componentes se almacenan por objeto de geometría. Para comparar con el motor general en pruebas, definir globalThis.TENSORIA_DISABLE_EXACT_052=true antes de crear una sesión nueva. Kretschmann y Weyl conservan sus rutas generales.

## Pruebas

- `node development/geometry-v0.52/test.cjs` comprueba el núcleo, variantes y retorno al motor general.
- `node development/geometry-v0.52/worker-test.cjs` ejecuta celdas en el Web Worker real con SymEngine WASM.
- `node development/geometry-v0.52/native-test.cjs` genera el proyecto y comprueba el puente nativo.
- Para una comparación simbólica independiente, ejecutar `node development/geometry-v0.52/test.cjs --json` y después `python3 development/geometry-v0.52/verify.py` en el mismo directorio. Requiere SymPy 1.14. Usar únicamente el data.json generado por la prueba. Se comparan 256 componentes covariantes y 256 mixtas mediante derivadas de Christoffel de segunda especie.
