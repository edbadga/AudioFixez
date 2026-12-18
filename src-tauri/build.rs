fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        cc::Build::new().cpp(true).file("src/icon.cpp").flag_if_supported("/std:c++17").define("_WIN32_WINNT", "0x0A00").compile("audiofixez_icon");
        for lib in ["Shell32", "User32", "Gdi32"] { println!("cargo:rustc-link-lib={lib}"); }
        println!("cargo:rerun-if-changed=src/icon.cpp");
    }
    tauri_build::build();
}
