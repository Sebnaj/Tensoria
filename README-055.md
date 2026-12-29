# Tensoria 0.55 experimental

Esta rama reúne los cambios de 0.53 a 0.55. El README general y las descargas estables corresponden a versiones anteriores. Guarda una copia de tus hojas antes de probar. macOS comparte identificador experimental con la 0.52.

## Arranque

Desde la raíz del ZIP descomprimido o del repositorio, con Node.js y Xcode instalados en macOS, ejecuta

```bash
node development/geometry-v0.55/build.cjs
open development/geometry-v0.55/.preview/Tensoria.xcodeproj
```

Pulsa ⌘R. Para Web, ejecuta `node web/server.cjs` y abre http://127.0.0.1:8765/. Esta versión se distribuye como código fuente.

## Prueba guiada

Usa una hoja nueva para cada bloque y una celda por línea.

```text
loadmetric(kerr);
riemann(2,3,2,3);
kretschmann();
riccisquared();
weylsquared();
verifygeometry();
```

Los resultados escalares compatibles presentan formas original, simplificada, factorizada y compacta cuando son distintas. Los botones reutilizan expresiones ya calculadas. La factorización extrae contenido entero y monomios comunes. La forma compacta reconoce factores completos iguales a definiciones asociadas, por ejemplo Sigma(r,theta). Es una forma de lectura. Para cálculos posteriores usa el resultado original o una referencia de celda. Las expresiones completas siguen disponibles. El índice inicial es 1.

```text
loadmetric(kerrnewmands);
RicciScalar();
Einstein{_i _j};
Weyl{_i _j _k _l};
weylsquared();
limitmetric(Q=0,Lambda=0);
limitcheck(kerr,Q=0,Lambda=0);
limitcheck(schwarzschild,Q=0,Lambda=0,a=0);
```

La convención es (-,+,+,+), con t,r,theta,phi y Lambda cosmológica. El escalar da 4 Lambda. También están disponibles kerrnewman, kerrds, rn y kottler. Las soluciones rotantes admiten edición de sus ecuaciones asociadas. Las dos estáticas usan el motor general.

limitmetric sustituye parámetros simultáneamente en la matriz, sin cambiar la geometría activa. No resuelve límites indeterminados. limitcheck compara con una métrica predeterminada en la misma carta y devuelve 1 si prueba la igualdad. Ante un residuo sin simplificar, informa qué componente no se pudo verificar.

```text
assume(z,0,5);
refine(abs(z));
assumptions();
clearassumptions();
```

Intervalo abierto con extremos enteros de hasta 12 dígitos. Se intersectan restricciones y se deduce el signo cuando procede. Las hipótesis son locales a la hoja. Conserva también assume(z,positive), negative, real y nonzero. No es un solucionador general de desigualdades.

```text
loadmetric(sphere2);
transformmetric([u,v],[u,2*v]);
chartscalar([u,v],[u,2*v]);
RicciScalar();
```

Escribe primero las nuevas coordenadas y después las antiguas en función de las nuevas, en el orden original. Se calcula la transformación local JᵀgJ. La esfera debe dar diag(1,4 sin(u)^2) y ambos escalares deben valer 2. chartscalar crea un cálculo aislado. Exige funciones auxiliares explícitas. El jacobiano debe ser invertible y se conservan las restricciones de la carta de partida. No se comprueba la inyectividad global.

## Verificación y alcance

verifygeometry() devuelve 1 al verificar la inversa, compatibilidad métrica, simetrías de Riemann, Bianchi algebraica, simetría y contracción de Ricci y traza de Weyl. Requiere una métrica compatible con la carta racional de cuatro dimensiones, bloque temporal-azimutal y dependencia racional en r y cos(theta). Para otras métricas usa checkgeometry(). La identidad de Weyl al cuadrado es K − 2 Ricci² + R²/3. La carta interna requiere sin(theta) distinto de cero. No se extiende el dominio a singularidades de coordenadas por cancelación algebraica.

## Pruebas reproducibles

Desde la raíz, ejecuta

```bash
node development/geometry-v0.55/test.cjs --json
python3 development/geometry-v0.55/verify.py
node development/geometry-v0.55/worker-test.cjs
node development/geometry-v0.55/native-test.cjs
```

Solo el segundo paso requiere SymPy. Lee únicamente el JSON local generado por la primera prueba. Compara 16 expresiones simbólicas en las cuatro métricas rotantes. El motor de la aplicación usa JavaScript BigInt y SymEngine.
