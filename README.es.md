# Tensoria

**Cálculo tensorial simbólico y geometría diferencial para relatividad general**

[English](README.md) | [Español](README.es.md)

Tensoria es un entorno de hojas de trabajo científicas para cálculo tensorial simbólico, geometría diferencial y relatividad general (RG). Cuenta con una aplicación nativa para macOS y otra de navegador destinada a Windows, Linux y macOS.

> **Estado del proyecto:** repositorio privado en desarrollo. Versiones de referencia: **macOS v0.36** y **Web v0.2**. Son bases de trabajo, **no versiones estables v1.0 certificadas**. Las dos interfaces todavía no son idénticas.

## Funcionalidades

| Área | Capacidades |
| --- | --- |
| Álgebra simbólica | Simplificación, expansión, factorización, sustituciones, ecuaciones, algunas hipótesis y manipulación de subexpresiones |
| Cálculo tensorial | Tensores por componentes, subida/bajada de índices, contracciones y derivadas covariantes de Levi-Civita |
| Curvatura | Símbolos de Christoffel, Riemann, Ricci, Einstein, Weyl e invariantes |
| Validación geométrica | Compatibilidad métrica, simetría de Ricci y algunas identidades de Bianchi |
| Dinámica relativista | Ecuaciones geodésicas, derivadas de Lie, verificación de Killing, transporte paralelo y términos de desviación geodésica |
| Hojas de trabajo | Varias hojas, Algebra Trail, sesiones guardadas, métricas con nombre y ayuda con buscador |
| Interfaz | Fondos verde, crema y blanco; idiomas español, inglés, francés e hindi (traducciones francesa e hindi incompletas) |

Algunas operaciones tienen **alcance limitado**. Por ejemplo, Tensoria construye ecuaciones geodésicas, pero no las integra de manera general. El motor simbólico no es un reemplazo completo de Maple.

## Plataformas

- **macOS v0.36:** aplicación nativa SwiftUI/AppKit en [macos/](macos/).
- **Web v0.2:** navegador y motor JavaScript/WebAssembly en un Web Worker, bajo [web/](web/), con servidor local Node.js.

Ambas contienen módulos matemáticos correspondientes, pero todavía conservan copias separadas y **no compilan desde una sola fuente compartida**. Consulta [convergencia del motor](docs/ENGINE-CONVERGENCE.md) y [compatibilidad web](web/README-WEB-PARITY.md).

## Instalación

### macOS

1. Instala Xcode en una versión compatible con tu macOS.
2. Abre `macos/Tensoria.xcodeproj`.
3. Compila y ejecuta desde Xcode.

El repositorio contiene código fuente; todavía no incluye un instalador macOS firmado y notarizado.

### Windows, Linux y macOS — Web

1. Instala [Node.js](https://nodejs.org/).
2. Abre una terminal en `web/`.
3. Ejecuta:

```bash
cd web
node server.cjs
```

4. Abre http://127.0.0.1:8765/ y mantén activo el servidor local.

En Windows también puedes utilizar `web/Start-Tensoria-Windows.cmd`; en Linux, `web/Start-Tensoria-Linux.sh`. La aplicación web funciona **localmente**: aún no hay una versión pública alojada.

**Tipografía matemática web:** se excluyeron los binarios de fuentes del código entregado en GitHub. Para recuperar toda la tipografía KaTeX, copia las fuentes del paquete previo de Tensoria Web v0.2 a `web/dist/vendor/katex/fonts/`. No subas fuentes de terceros sin verificar los permisos de redistribución.

## Ejemplos

Introduce cada instrucción en una celda distinta, siguiendo el orden indicado.

**Geodésicas de Minkowski en 1+1 dimensiones**

```text
metric([t,x],[-1,1]);
geodesics();
```

Resultado esperado: `acc_t = 0`, `acc_x = 0`.

**Curvatura de Schwarzschild**

```text
loadmetric(schwarzschild);
riccisquared();
weylsquared();
simplify(weylsquared()-48*M^2/r^6);
```

Ricci al cuadrado se anula. Weyl al cuadrado es equivalente a `48*M^2/r^6`. La última comprobación debe devolver `0`, aunque el invariante aparezca en una forma algebraica poco compacta.

**Derivada de Lie**

```text
metric([t,x],[-1,1]);
liederivative([1,0],t^2+x);
```

Resultado esperado: `2*t`.

**Guardar una métrica personalizada**

```text
metric([t,x],[-1,1]);
savemetric(flat2);
```

En un worksheet nuevo, usa `loadmetric(flat2);`. Los nombres no distinguen mayúsculas y minúsculas: volver a guardar `FLAT2` debe **fallar sin sobrescribir**. Reejecutar la celda original de guardado también provocará un error de duplicado si ya se guardó correctamente.

## Pruebas

Para ejecutar las pruebas existentes de JavaScript:

```bash
cd web
node test-all.cjs
```

```bash
cd macos
node gr-dynamics-036-test.cjs
```

El repositorio incluye configuración de GitHub Actions. Las pruebas automatizadas **no certifican** la compilación nativa en Xcode, la interfaz en navegadores reales de Windows/Linux, la cancelación manual ni todas las geometrías de investigación.

## Limitaciones conocidas

- Algunas expresiones simbólicas de Kerr superan los límites de complejidad.
- La simplificación racional y trigonométrica puede devolver expresiones equivalentes, pero poco compactas.
- Las traducciones al francés y al hindi siguen incompletas.
- Mac y web presentan diferencias visuales; falta validar completamente los archivos `.tw` entre equipos reales.
- La cancelación web termina el Web Worker y restaura la sesión guardada, sin interrumpir internamente SymEngine.
- No se afirma que ya existan integración general de ecuaciones diferenciales, herramientas completas de tétradas/ADM ni modo separado de índices tensoriales abstractos.

Detalles en [notas macOS](macos/RELEASE-v0.36.md) y [notas web](web/README-WEB-PARITY.md).

## Organización y colaboración

```text
macos/    Aplicación nativa macOS
web/      Aplicación de navegador
docs/     Arquitectura y convergencia
.github/  Pruebas automáticas
```

La carpeta única `engine/` es todavía un **objetivo futuro**; actualmente tenemos dos copias del motor, una por plataforma.

Política acordada: `main` conserva las versiones aprobadas; desarrollamos en ramas separadas (y rutas experimentales aisladas cuando corresponda), ejecutamos pruebas matemáticas y de regresión, comprobamos cada sistema, abrimos un Pull Request y **fusionamos solo después de tu aprobación explícita**. Las reglas técnicas de protección de rama deben configurarse aparte en GitHub.

## Documentación

- [macOS v0.36](macos/README-v0.36.md)
- [Compatibilidad y límites web](web/README-WEB-PARITY.md)
- [Sintaxis tensorial](web/TENSORS.md)
- [Convenciones de curvatura](web/CURVATURE.md)
- [Convergencia del motor](docs/ENGINE-CONVERGENCE.md)
- [Avisos de terceros](web/THIRD-PARTY-NOTICES.md)

## Colaboradores y agradecimientos

Tensoria es un proyecto de software científico de vocación colaborativa. Incorporaremos nombres y afiliaciones de colaboradores cuando se confirmen y autoricen. SymEngine y demás dependencias conservan sus propios requisitos de atribución y licencias.

## Licencia

El repositorio contiene una [licencia AGPL-3.0](LICENSE) y avisos de componentes externos. Antes de hacerlo público, se requiere auditar dependencias, derechos y redistribución de binarios. Este documento no modifica las licencias existentes.

---

**Software científico en desarrollo:** verifica independientemente los resultados simbólicos importantes. Al reportar un error, incluye métrica, coordenadas, convenciones, comandos y resultado obtenido.
