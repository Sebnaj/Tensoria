# Tensoria v0.43 — Álgebra simbólica y ecuaciones de campo/EDP

Esta versión reúne en una sola actualización los bloques previstos originalmente para **v0.45** (álgebra simbólica) y **v0.49** (ecuaciones de campo y EDP). Parte de v0.42 y conserva el parche del cierre de pestañas, la recuperación de archivos .tw, el control de Execute All y las seis métricas preinstaladas.

## Novedades matemáticas

- `algebracheck(A,B)`: compara dos expresiones escalares, conserva restricciones de denominadores, distingue equivalencia demostrada, contradicción numérica y residuo simbólico no resuelto.
- `fielddiagnose([ecuaciones])`: identifica ceros exactos, contradicciones constantes y las restricciones algebraicas conservadas. No afirma independencia funcional o diferencial.
- `fieldbasis`: añade una comprobación de contradicciones con pivotes simbólicos supuestos no nulos; las ramas singulares deben estudiarse por separado.
- `pdechecksystem([ecuaciones],[coordenadas])`: comprueba condiciones necesarias de derivadas mixtas de una misma función (2–24 ecuaciones, 2–4 coordenadas, máximo 128 comparaciones). No demuestra integrabilidad global.
- `pdeprolongrules`: rechaza reglas incompatibles surgidas de prolongaciones a una misma derivada mixta.
- Regresiones adicionales de `solve`, `factor`, `normal`, `cancel`, `collect` y sustituciones. Estos comandos mantienen sus límites anteriores; no se ha implementado un solver general no lineal.

## Ejemplos

```text
algebracheck(x^2-1,(x-1)*(x+1));
algebracheck((x^2-1)/(x-1),x+1);
algebracheck(x^2,x);
fielddiagnose([x=0,x=0,x*y=0]);
fielddiagnose(fieldequations(Einstein,0));
fieldbasis([a*x=0,a*x=1],[x]);
pdechecksystem([diff(f(t,x),t)=x,diff(f(t,x),x)=t],[t,x]);
pdechecksystem([diff(f(t,x),t)=x,diff(f(t,x),x)=2*t],[t,x]);
pdechecksystem([diff(f(t,x),t)=a*x,diff(f(t,x),x)=b*t],[t,x]);
```

Una igualdad puede ser válida únicamente en el dominio donde ambas expresiones están definidas. Una condición simbólica no resuelta no equivale a una demostración de compatibilidad.

## Compilar en Xcode de tu Mac, sin GitHub Actions

1. En GitHub, cambia a la rama **development/macos-v0.43** y elige **Code > Download ZIP**.
2. Descomprime el repositorio **completo**, con las carpetas de versiones anteriores. Instala Xcode y Node.js en tu Mac.
3. Abre Terminal en la carpeta descomprimida y ejecuta:

```bash
bash COMPILAR_LOCAL_TENSORIA_V043.command
```

4. El script genera `development/macos-v0.43/.preview/Tensoria.xcodeproj`, ejecuta las comprobaciones locales de v0.42 y v0.43 con Node.js, y abre Xcode si pasan.
5. En Xcode selecciona el esquema Tensoria, destino **My Mac**, y pulsa **Product > Run (⌘R)**.
6. Si necesitas un DMG, puedes crearlo **localmente** después de preparar el proyecto:

```bash
bash development/macos-v0.43/.preview/package-dmg.sh
```

La generación y las pruebas anteriores suceden en **tu Mac**; no activan workflows en GitHub. Esta entrega **no es una compilación macOS validada** ni un DMG generado.

## Pruebas manuales después de compilar

- Cerrar pestañas llenas, vacías, seleccionadas y la última pestaña.
- Guardar, abrir y restaurar un documento .tw, comprobando resultados y referencias.
- Ejecutar un worksheet con un error intermedio: detenerse en la celda con error, sin reintentos ni ejecución de posteriores.
- Ejecutar los ejemplos matemáticos de arriba y distinguir errores, condiciones pendientes e identidades verificadas.
- Comprobar que las seis métricas continúan en Popular Metrics.

La rama `main` permanece sin modificar. El proyecto Xcode generado depende de los overlays de las versiones anteriores, por lo que **no hay que descargar solamente la carpeta v0.43**.
