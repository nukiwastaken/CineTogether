pub fn valid(key: &str) -> bool {
    (key.len() == 32 && key.bytes().all(|c| c.is_ascii_hexdigit()))
        || (key.starts_with("eyJ")
            && key.len() <= 4096
            && key.split('.').count() == 3
            && key
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"._-".contains(&c)))
}
