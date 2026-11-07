# Tensoria v0.45 — validación científica y diagnóstico de rendimiento

Esta versión **consolida v0.44 sin agregar comandos redundantes**. Su propósito es disponer de pruebas independientes de curvatura, contrastes contra el motor simbólico y un modo seguro de detectar cálculos costosos en la Mac.

**Herencia:** v0.42 (cierre de pestañas, recuperación .tw y ejecución segura), v0.43 (álgebra, sistemas de campo/EDP) y v0.44 (seis métricas y diez notebooks de geometría).

## Lo que sí está demostrado

`test-curvature-045.cjs` calcula independientemente el tensor de Ricci y Einstein a partir de derivadas numéricas de la métrica, **sin llamar al motor simbólico de Tensoria**. Usa la convención R^a_{bcd}=∂_c Γ^a_{db}-∂_d Γ^a_{cb}+... y firma (-,+,+,+). Acepta errores acotados de diferencias finitas, no los interpreta como igualdad simbólica exacta.

Comprueba:
- Minkowski, Schwarzschild y Kerr: Ricci y escalar de curvatura numéricamente cero en puntos regulares.
- Vaidya entrante: `G_vv=2 M_v/r²`, componentes restantes cero y escalar cero, usando una función M(v) de prueba.
- LTB, Szekeres I, Szekeres II y Szekeres–Szafron general: límites geométricos FLRW planos en los que `G_tt=3(H/a)²`, `G_ii/g_ii=-(H/a)²` y `R=6(H/a)²` cuando `a(t)=1+H*t` y H es constante.
- **Importante:** el límite FLRW usado para LTB demuestra una identidad de geometría. **No** implica que el ansatz arbitrario de prueba satisfaga las ecuaciones dinámicas de polvo sin presión.

Estos casos se ejecutan en Node.js local sin Xcode ni WASM, pero no prueban las ecuaciones simbólicas con funciones libres arbitrarias.

## Contraste real con el motor y rendimiento

`test-engine-curvature-045.cjs` levanta el motor Node/WASM integrado en un proceso separado por caso y registra tiempos y longitud del resultado en `.preview/performance-045.json`. El modo normal ejecuta solo controles relativamente ligeros:

```bash
node development/macos-v0.45/test-engine-curvature-045.cjs
```

Pruebas adicionales, **optativas y solo locales**:

```bash
node development/macos-v0.45/test-engine-curvature-045.cjs --extended
node development/macos-v0.45/test-engine-curvature-045.cjs --heavy --i-understand
```

- `--extended`: Schwarzschild vacío y Vaidya `G_vv`.
- `--heavy --i-understand`: Kerr, LTB y Szekeres con curvatura que puede consumir mucho tiempo o memoria.
- Cada cálculo tiene un límite de tiempo y se detiene automáticamente si lo supera.
- Se utiliza `--max-old-space-size=1024` para el *heap de JavaScript*; **no garantiza un límite de memoria total** porque WASM puede usar memoria adicional.
- Los resultados pesados sin un oráculo matemático completo se registran como **no verificados**, aunque el motor devuelva una expresión.
- Una simplificación simbólica no demostrada tampoco cuenta como resultado matemático validado.

Esto nos permite identificar fallos concretos de precisión, rendimiento y uso de memoria **antes** de modificar algoritmos centrales. No se han realizado optimizaciones de las operaciones simbólicas sin evidencia de un caso patológico reproducible.

## Proyecto local para Xcode

1. GitHub > rama `development/macos-v0.45` > **Code > Download ZIP** (descarga TODO el repositorio).
2. Descomprime. En tu Mac necesitas Xcode y Node.js.
3. Abre Terminal en la raíz y ejecuta:

```bash
bash COMPILAR_LOCAL_TENSORIA_V045.command
```

4. El script ejecuta comprobaciones independientes y locales, prepara `development/macos-v0.45/.preview/Tensoria.xcodeproj` y abre Xcode. Selecciona **My Mac** y pulsa **Product > Run (⌘R)**.
5. DMG opcional, también local: `bash development/macos-v0.45/.preview/package-dmg.sh`.

**Nunca ejecuta GitHub Actions.** Los nueve notebooks individuales y el maestro se conservan en `development/macos-v0.44/notebooks/` y siguen disponibles en v0.45.

## Trabajo que todavía NO se puede marcar como completo

- Compilación y aceptación AppKit en el Mac del usuario; cierre de pestañas y persistencia .tw en casos reales.
- Verificación simbólica de toda la curvatura y los sistemas de Einstein para LTB, Kerr y Szekeres I/II con funciones arbitrarias.
- Métricas de tiempo y memoria medidas en el hardware real del usuario, y optimización específica basada en esos datos.
- Validación a través de singularidades de coordenadas, ramas especiales y condiciones de contorno.

Las pruebas y scripts forman parte del código, pero **no deben presentarse como ejecutados por Xcode** hasta recibir resultados locales.

## Referencias de ecuaciones

- [Kerr, formulación Boyer–Lindquist y Ricci nulo — MathWorld](https://mathworld.wolfram.com/KerrMetric.html).
- [Vaidya generalizada, tensor de Einstein y convención entrante — artículo científico](https://pmc.ncbi.nlm.nih.gov/articles/PMC8622313/).
- [Métrica de Kerr y determinante — blackhole.org](https://blackhole.org/reference/spacetimes-coordinates/kerr-charts/).
