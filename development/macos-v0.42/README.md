# Tensoria v0.42 — estabilización consolidada

Esta sola versión integra el trabajo planeado originalmente para **v0.42, v0.43 y v0.44**. Conserva los cambios científicos y las seis métricas de v0.41. Rama privada de desarrollo; no se ha fusionado a main.

## Qué cambia

- Editor AppKit: mantiene la selección de texto válida y evita que callbacks diferidos vuelvan a enfocar una vista ya desmontada.
- .tw: validación de archivos abiertos (versión 1, tamaño máximo 128 MB, 1–4096 celdas, IDs sin duplicados). El guardado sigue siendo atómico.
- Recuperación tras un cierre inesperado: conserva las rutas de los documentos en la copia de recuperación (sin alterar el formato .tw), repara identidades duplicadas en la copia recuperada, restaura una celda si estaba vacía y marca todos los documentos restaurados como modificados para exigir confirmación al cerrarlos.
- Ejecución: mantiene resultados anteriores, no avanza el foco tras un error, muestra diagnósticos del motor en la celda implicada, conserva la ejecución secuencial y nunca reintenta automáticamente. Corrige la limpieza de requests fallidas al iniciar.
- Prueba local de invariantes: test-stability.cjs. No requiere GitHub Actions.

## Descargar y abrir en tu Mac (sin GitHub Actions)

1. Abre la rama **development/macos-v0.42** en el repositorio privado Sebnaj/Tensoria.
2. Usa **Code > Download ZIP** y descomprime el repositorio completo.
3. En Terminal, entra a la carpeta descomprimida y ejecuta:

       bash COMPILAR_LOCAL_TENSORIA_V042.command

   Necesitas Xcode y Node.js. El comando prepara una carpeta local .preview, ejecuta comprobaciones de fuente y abre el proyecto Xcode.
4. En Xcode selecciona el esquema **Tensoria**, destino **My Mac**, y usa **Product > Run** (Cmd+R).
5. Opcional: para generar un DMG EN TU MAC, después de preparar el proyecto:

       bash development/macos-v0.42/.preview/package-dmg.sh

   Estas operaciones NO ejecutan workflows de GitHub. El DMG no se ha compilado ni validado en esta entrega.

## Pruebas gráficas que aún deben hacerse en macOS

- Abrir varias pestañas y cerrar la activa, una modificada y la última pestaña sin crashes.
- Guardar, cerrar y volver a abrir un .tw; verificar fuentes, orden y resultados.
- Restaurar autosave de una sesión interrumpida; comprobar la marca de cambios sin guardar y la confirmación al cerrar.
- Ejecutar varias celdas, insertar una instrucción con error en el medio y usar Run All: detenerse en ella, mostrar error, cursor al final, no ejecutar posteriores.
- Corregir el error, ejecutar de nuevo, cancelar una operación larga y verificar ausencia de bucles.
- Comprobar el menú de las seis métricas de v0.41.

## Límites de aceptación

Sin Xcode no es posible verificar el runtime gráfico AppKit. Las comprobaciones de fuente no sustituyen a la compilación nativa. **Esta entrega es código fuente para que compiles localmente**, no una aplicación binaria ya verificada.

El proyecto Xcode se genera usando las carpetas anteriores v0.38, v0.40 y v0.41: deben conservarse dentro del repositorio completo.
