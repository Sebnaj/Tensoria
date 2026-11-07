# Tensoria v0.44 — validación geométrica de modelos relativistas

**Alcance:** consolidación de los bloques antes planeados para v0.46 (geometría y Kerr), v0.47 (LTB/Vaidya) y v0.48 (Szekeres–Szafron I/II). Se basa en v0.43, conservando las seis métricas preinstaladas, los comandos de campo/EDP y los parches de pestañas, documentos .tw y Execute All.

**Entrega:** código fuente para preparar y compilar en Xcode LOCALMENTE. No se ha invocado GitHub Actions ni se ha generado un DMG.

## Notebooks (.tw)

En `development/macos-v0.44/notebooks/` hay **diez archivos .tw**:

- **00-MAESTRO-seis-metricas.tw**: seis modelos solicitados en un único worksheet. Cada `loadmetric(...)` está precedido inmediatamente por una celda `restart();`.
- **00-Minkowski-control.tw**, **01-Schwarzschild-control.tw**, **02-FLRW-flat-control.tw**: geometrías conocidas de control.
- **10-Kerr.tw**, **20-Vaidya.tw**, **30-LTB.tw**.
- **40-Szekeres-Szafron-general.tw**, **41-Szekeres-I.tw**, **42-Szekeres-II.tw**.

Cada notebook individual también inicia con `restart();` justo antes de `loadmetric(...)`, seguido de `fieldcomponents(g);`. Su contenido está listo para ser abierto con File > Open Worksheet en Tensoria.

**Recomendación:** para resultados de curvatura que puedan tardar, usa los notebooks INDIVIDUALES. El maestro sirve para inspeccionar las seis métricas y sus matrices. Como `restart()` reinicia la sesión activa, los resultados de las secciones anteriores del maestro pueden quedar marcados como obsoletos aunque se hayan mostrado correctamente. Un maestro no mantiene las seis geometrías activas simultáneamente.

## Validación independiente que incluye v0.44

`test-goldens-044.cjs` evalúa expresiones del catálogo con un evaluador numérico independiente del motor WASM y las compara con identidades analíticas:

- Kerr: bloque t–phi, determinante, `a=0` → Schwarzschild.
- Vaidya entrante: `g_vr=1`, inversa radial, masa de Misner–Sharp `M(v)`; derivada de `g_vv` y el coeficiente esperado de flujo nulo (no es un cálculo del tensor Einstein).
- LTB: forma radial, radio areal y `M_MS = R/2*(R_t^2+k)`, con `k=-2E`.
- Szekeres–Szafron I: subfamilia esférica con coordenadas estereográficas.
- Szekeres–Szafron II: `beta_z=0` y subfamilia FLRW espacialmente plana.
- Forma exponencial general: coeficientes transversales y libertad de `beta_z`.

`test-runtime-044.cjs` carga las métricas en el motor real empaquetado, verifica orden de coordenadas, matriz 4×4 y componentes destacadas. La versión rápida prueba Minkowski, Schwarzschild, Kerr y Vaidya; `--all` amplía las comprobaciones a nueve presets; `--master` ejecuta también el notebook maestro con sus seis reinicios.

**No afirmar que se ha demostrado el tensor de Ricci genérico de Kerr, Vaidya, LTB o Szekeres.** La suite rápida y los goldens numéricos verifican datos de la métrica y límites seleccionados. Las pruebas de Ricci/Einstein con funciones arbitrarias requieren una ejecución diferenciada y pueden desbordar memoria; siguen como aceptación científica pendiente.

## Preparación y compilación local

1. Abre en GitHub la rama privada `development/macos-v0.44`, selecciona **Code > Download ZIP** y descomprime el repositorio COMPLETO.
2. Con Xcode y Node.js instalados en tu Mac, abre Terminal en la raíz del repositorio y ejecuta:

```bash
bash COMPILAR_LOCAL_TENSORIA_V044.command
```

3. El comando ejecuta las pruebas independientes, genera las capas de fuente 0.38→0.44, ejecuta las regresiones locales y abre `development/macos-v0.44/.preview/Tensoria.xcodeproj`.
4. En Xcode selecciona el esquema Tensoria y **My Mac**. Ejecuta **Product > Run** (`⌘R`). La compilación corre en tu Mac: **no consume minutos de GitHub Actions**.
5. Opcional, para un DMG local (solo después de preparar .preview): `bash development/macos-v0.44/.preview/package-dmg.sh`.

## Más pruebas, también locales

```bash
node development/macos-v0.44/test-runtime-044.cjs --all
node development/macos-v0.44/test-runtime-044.cjs --all --master
```

Para pruebas de curvatura costosas, abrir primero un notebook individual y ejecutar sus celdas de forma incremental. Ver `GOLDENS-044.md`.

## Seguridad de costos y de ramas

Los workflows siguen siendo **solo manuales**. No modificar `main`, no iniciar Actions, no generar DMG en servidores GitHub. Los notebooks son archivos de código fuente y no generan cargos por sí mismos.

**Aceptación faltante:** compilación real en Apple Silicon, UI y cierre de pestañas, estabilidad de .tw en uso real y verificación curvatura genérica de los modelos; no declarar esas tareas completadas sin pruebas.
