use std::{env, fs, path::PathBuf};

#[path = "src/tmdb_credential.rs"]
mod tmdb_credential;

fn main() {
    println!("cargo:rerun-if-env-changed=CINETOGETHER_FAMILY_KEY_FILE");
    println!("cargo:rerun-if-changed=src/tmdb_credential.rs");
    let output = PathBuf::from(env::var_os("OUT_DIR").expect("Cargo must set OUT_DIR"));
    let key = env::var_os("CINETOGETHER_FAMILY_KEY_FILE").map(|path| {
        let path = PathBuf::from(path)
            .canonicalize()
            .expect("TMDB family key file could not be located");
        println!("cargo:rerun-if-changed={}", path.display());
        let content = fs::read_to_string(path).expect("TMDB family key file could not be read");
        let key = content.trim();
        assert!(
            tmdb_credential::valid(key),
            "Invalid TMDB family key format"
        );
        key.to_owned()
    });
    fs::write(output.join("tmdb-family-key"), key.unwrap_or_default())
        .expect("Could not prepare the TMDB family key for compilation");
    tauri_build::build()
}
