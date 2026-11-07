# Geometría v0.44 — identidades de referencia y aceptación científica

Convención común: firma `(-,+,+,+)`, `G=c=1` y coordenadas indicadas en cada notebook. Las seis métricas se basan en los presets documentados desde v0.41. Ninguna carga `loadmetric` impone automáticamente ecuaciones de materia, vacío, ni evolución.

| Modelo | Identidad o límite verificable | Estado del test 044 |
|---|---|---|
| Minkowski | `G_ab=0` | Notebook de control; probar en Xcode y pruebas heredadas |
| Schwarzschild | `G_ab=0` | Notebook de control; verificado previamente en v0.41 |
| FLRW plana | `diag(-1,a²,a²,a²)` | Carga y forma; sin imponer `G_ab=0` |
| Kerr | `det(g)=-Sigma² sin²(theta)`; `a=0` → Schwarzschild | Golden numérico independiente |
| Vaidya entrante | `g_vr=1`, `g_rr=0`, `M_MS=M(v)`; objetivo `G_vv=2 M_v/r²` | Masa y estructura verificadas numéricamente; EFE no calculada |
| LTB | `g_rr=R_r²/(1-k)`; `M_MS=R(R_t²+k)/2` | Golden numérico con R(t,r) de prueba |
| Szekeres-Szafron general | `g_zz=exp(2alpha)`, `g_xx=g_yy=exp(2beta)` | Golden numérico |
| Clase I | subfamilia esférica `nu=-log[(1+x²+y²)/2]` (eps=1) | Límite numérico con `nu_z=0` |
| Clase II | `beta_z=0`; `k0=0,lambda=0,U=V1=V2=0,W=1/2` → FLRW plana | Golden numérico |

### Ejecuciones geométricas opcionales en Tensoria

No activar todos estos comandos en un único `Run All` sobre el maestro: los cálculos en 4D con funciones arbitrarias pueden consumir mucha memoria, y un `restart()` invalida la sesión anterior. Preferir notebooks individuales.

- **Schwarzschild de control:** en su notebook, tras cargar la métrica, `fieldequations(Einstein,0);` debe producir `[]`.
- **Kerr:** tras `loadmetric(kerr)`, probar por separado `scalar();` (esperado 0) o componentes de Ricci (esperadas 0). Si el motor tarda excesivamente, cancelar; no se declarará validado automáticamente.
- **Vaidya:** tras `loadmetric(vaidya)`, probar `scalar();` (esperado 0) y `einstein(1,1);` (esperado `2*diff(M(v),v)/r^2`; índice 1 corresponde a v). El flujo entrante positivo requiere `M_v >= 0`.
- **LTB:** el modelo LTB no es vacío genéricamente; para comprobar su materia/polvo hay que imponer la evolución y el perfil de masa por separado. No se debe pedir `Einstein=0` sin ello.
- **Szekeres I:** el preset compacto no impone la relación cuadrática característica de `exp(-nu)`; no presentar una solución completa antes de imponerla. La clase I genérica exige `beta_z != 0`.
- **Szekeres II:** el ansatz garantiza `beta_z=0` y permite un límite FLRW espacialmente plano; la evolución y la materia siguen sin imponer.

### Referencias externas de comprobación

- Kerr: Oxford Academic, *Black holes*, sección Boyer–Lindquist: https://academic.oup.com/book/56195/chapter/443487994
- Vaidya entrante y fuente de polvo nulo: Eric Gourgoulhon, *Geometry and Physics of Black Holes*: https://relativite.obspm.fr/blackholes/bholes.pdf
- Métrica LTB en términos de E(r): artículo sobre LTB y McVittie: https://link.springer.com/article/10.1140/epjc/s10052-025-13777-y
- Derivadas en Vaidya generalizado: https://pmc.ncbi.nlm.nih.gov/articles/PMC8622313/

### Interpretación científica

Que `fieldcomponents(g)` se muestre correctamente prueba la carga de componentes y la representación matricial, NO que el tensor de Einstein de una familia arbitraria se haya calculado correctamente. Los goldens numéricos son casos concretos elegidos lejos de singularidades; no cubren todas las ramas paramétricas. Los errores simbólicos deben reportarse, nunca reemplazarse por una identidad supuesta.
