# AudioFixez

Aplicación de escritorio para **Windows** que detecta canales de audio de una aplicación cuyo nivel quedó reducido y los restaura al 100 %. Por ejemplo, si el canal izquierdo o derecho de una sesión quedó al 12 %, AudioFixez lo muestra y permite repararlo.

La reparación actúa sobre los niveles de canal de las sesiones de la aplicación seleccionada. No amplifica el audio, ni cambia el volumen principal, el estado de silencio o el dispositivo de salida. Si el problema está en los altavoces, el controlador o el balance general de Windows, esta reparación puede no resolverlo.

## Ejecutar en Windows

Requiere Node.js, Rust con el toolchain MSVC, Visual Studio C++ Build Tools, Windows SDK y WebView2. En PowerShell:

```powershell
git clone https://github.com/edbadga/AudioFixez.git
cd AudioFixez
npm install
npm run dev
```

`npm run portable` genera el ejecutable sin instalador. `npm run build` genera el instalador NSIS.

## Uso

1. Reproduce audio en la aplicación que quieres revisar y pulsa **Scan**.
2. Selecciona la aplicación. Verás el nivel más bajo de cada canal entre sus sesiones visibles.
3. Si hay canales reducidos, baja el volumen de los altavoces y pulsa **Repair channels**. Confirma la acción. Se restablecerán también los ajustes intencionales de balance de esas sesiones.
4. Vuelve a escanear para comprobar el resultado. La app avisa si alguna sesión no se pudo leer.

## Código

- `src-tauri/src/main.rs`: escaneo de sesiones y reparación de canales en Windows.
- `src-tauri/src/icon.cpp`: extracción de iconos de aplicaciones.
- `ui/`: interfaz compacta con tema claro y oscuro del sistema.

Si una versión anterior de AudioFixez cambió el dispositivo de salida de una aplicación, restáuralo en el Mezclador de volumen de Windows antes de usar esta versión. Esta versión no utiliza el antiguo registro `route-recovery.json`.

Autor: https://github.com/edbadga

Donaciones: https://www.paypal.com/donate/?hosted_button_id=TJ6QT65ZCJKGS
