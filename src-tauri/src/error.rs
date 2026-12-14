use serde::Serialize;
#[derive(Debug, Serialize)]
pub struct AppError {
    pub code: &'static str,
    pub message: &'static str,
}
impl AppError {
    pub fn new(code: &'static str, message: &'static str) -> Self {
        Self { code, message }
    }
    pub fn storage() -> Self {
        Self::new(
            "storage",
            "Не удалось прочитать или записать библиотеку. Проверьте доступ к папке данных приложения.",
        )
    }
    pub fn invalid() -> Self {
        Self::new(
            "invalid_data",
            "Файл библиотеки повреждён или имеет неподдерживаемый формат.",
        )
    }
}
pub type Result<T> = std::result::Result<T, AppError>;
