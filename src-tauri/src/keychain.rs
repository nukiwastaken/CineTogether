use crate::error::{AppError, Result};
#[cfg(target_os = "macos")]
const SERVICE: &str = "com.cinetogether.desktop.tmdb";
#[cfg(target_os = "macos")]
const ACCOUNT: &str = "user-api-key";
fn failure() -> AppError {
    AppError::new(
        "keychain",
        "Системное хранилище ключей недоступно. Проверьте доступ и повторите попытку.",
    )
}

#[cfg(target_os = "macos")]
pub fn read() -> Result<Option<String>> {
    match security_framework::passwords::get_generic_password(SERVICE, ACCOUNT) {
        Ok(bytes) => String::from_utf8(bytes).map(Some).map_err(|_| failure()),
        Err(error) if error.code() == -25300 => Ok(None),
        Err(_) => Err(failure()),
    }
}
#[cfg(target_os = "macos")]
pub fn save(key: &str) -> Result<()> {
    security_framework::passwords::set_generic_password(SERVICE, ACCOUNT, key.as_bytes())
        .map_err(|_| failure())
}
#[cfg(target_os = "macos")]
pub fn delete() -> Result<()> {
    match security_framework::passwords::delete_generic_password(SERVICE, ACCOUNT) {
        Ok(()) => Ok(()),
        Err(error) if error.code() == -25300 => Ok(()),
        Err(_) => Err(failure()),
    }
}
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
pub fn read() -> Result<Option<String>> {
    Err(failure())
}
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
pub fn save(_: &str) -> Result<()> {
    Err(failure())
}
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
pub fn delete() -> Result<()> {
    Err(failure())
}

#[cfg(target_os = "windows")]
pub use windows::{delete, read, save};

#[cfg(target_os = "windows")]
mod windows {
    use super::{failure, Result};
    use std::{ptr, slice};
    use windows_sys::Win32::{
        Foundation::{GetLastError, ERROR_NOT_FOUND},
        Security::Credentials::{
            CredDeleteW, CredFree, CredReadW, CredWriteW, CREDENTIALW, CRED_PERSIST_LOCAL_MACHINE,
            CRED_TYPE_GENERIC,
        },
    };

    fn target() -> Vec<u16> {
        #[cfg(test)]
        let name = format!("com.cinetogether.test.tmdb.{}", std::process::id());
        #[cfg(not(test))]
        let name = "com.cinetogether.desktop.tmdb";
        name.encode_utf16().chain([0]).collect()
    }

    pub fn read() -> Result<Option<String>> {
        let target = target();
        let mut credential = ptr::null_mut();
        // Windows allocates the credential and owns the contained pointers until CredFree.
        unsafe {
            if CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut credential) == 0 {
                return if GetLastError() == ERROR_NOT_FOUND {
                    Ok(None)
                } else {
                    Err(failure())
                };
            }
            let record = &*credential;
            let result = if record.CredentialBlobSize == 0 {
                Ok(None)
            } else {
                let bytes = slice::from_raw_parts(
                    record.CredentialBlob,
                    record.CredentialBlobSize as usize,
                );
                String::from_utf8(bytes.to_vec())
                    .map(Some)
                    .map_err(|_| failure())
            };
            CredFree(credential.cast());
            result
        }
    }

    pub fn save(key: &str) -> Result<()> {
        if key.len()
            > windows_sys::Win32::Security::Credentials::CRED_MAX_CREDENTIAL_BLOB_SIZE as usize
        {
            return Err(super::AppError::new(
                "invalid_key",
                "Токен слишком длинный для Windows. Используйте API Key TMDB из 32 символов.",
            ));
        }
        let mut target = target();
        let mut name: Vec<u16> = "CineTogether".encode_utf16().chain([0]).collect();
        let mut secret = key.as_bytes().to_vec();
        let credential = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: target.as_mut_ptr(),
            CredentialBlobSize: secret.len() as u32,
            CredentialBlob: secret.as_mut_ptr(),
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            UserName: name.as_mut_ptr(),
            ..Default::default()
        };
        // All buffers remain alive for the duration of this synchronous call.
        if unsafe { CredWriteW(&credential, 0) } == 0 {
            Err(failure())
        } else {
            Ok(())
        }
    }

    #[test]
    #[ignore = "requires a Windows credential vault"]
    fn credential_round_trip() {
        assert!(read().unwrap().is_none());
        assert!(save(&"a".repeat(2561)).is_err());
        save("test-value").unwrap();
        let saved = read();
        delete().unwrap();
        assert_eq!(saved.unwrap().as_deref(), Some("test-value"));
        assert!(read().unwrap().is_none());
    }

    pub fn delete() -> Result<()> {
        let target = target();
        // GetLastError belongs to the failing CredDeleteW call on this thread.
        unsafe {
            if CredDeleteW(target.as_ptr(), CRED_TYPE_GENERIC, 0) != 0
                || GetLastError() == ERROR_NOT_FOUND
            {
                Ok(())
            } else {
                Err(failure())
            }
        }
    }
}

pub fn validate(key: &str) -> Result<()> {
    if crate::tmdb_credential::valid(key) {
        Ok(())
    } else {
        Err(AppError::new(
            "invalid_key",
            "Введите TMDB API Key (32 hex-символа) или API Read Access Token.",
        ))
    }
}
