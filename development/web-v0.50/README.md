# Tensoria Web 0.50 — paquete validado

La versión aprobada previamente como 0.50b se publica bajo el nombre **Tensoria Web 0.50**. Los archivos canónicos de distribución están en [`web/dist/`](../../web/dist/) y el manual en [`web/MANUAL.md`](../../web/MANUAL.md).

El generador original de Web 0.50 se ha reemplazado por un **validador/copista de la instantánea aprobada** para no reintroducir accidentalmente el código anterior. `node development/web-v0.50/build.cjs` ejecuta las pruebas locales de `web/test-all.cjs` y copia `web/dist` a `.preview`, sin alterar el motor.

GitHub Actions está configurado en **modo manual**; subir commits no ejecuta compilaciones. Para usuarios nuevos: [README de la raíz](../../README.md) · [Inicio web](../../web/README.md) · [Mac](../../macos/README.md).
