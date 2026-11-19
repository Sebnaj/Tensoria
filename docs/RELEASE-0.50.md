# Tensoria 0.50 — guía de distribución

**macOS 0.50**: aplicación nativa compilada para Apple Silicon (arm64), DMG con firma de prueba no notarizado. La rama congelada de distribución es [`release/v0.50-dmg`](https://github.com/Sebnaj/Tensoria/tree/release/v0.50-dmg). El DMG generado por GitHub Actions no está incluido como binario en el repositorio; los artefactos de Actions pueden caducar. Para instalar: [guía Mac](../macos/README.md).

**Web 0.50**: la versión anteriormente identificada como 0.50b es ahora la versión publicada como 0.50. Sus archivos completos están en `web/` y `web/dist/` con motor WASM integrado; se ejecuta localmente con Node.js en 127.0.0.1:8765. Para instalar: [guía Web](../web/README.md).

**Cálculos que se han probado**: esfera RicciScalar=2, ecuaciones de vacío Minkowski=[], carga de Kerr con ecuaciones asociadas, Christoffel por coordenadas, import/export `.tw` en el motor web y Stop tras un cálculo costoso de Kerr según la prueba del usuario. No equivale a la prueba formal de todas las ecuaciones simbólicas ni a una verificación completa `.tw` entre aplicaciones en hardware real.

No se ejecuta GitHub Actions al actualizar el código de 0.50. Los workflows siguen siendo de activación manual.
