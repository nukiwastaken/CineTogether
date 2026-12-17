export function accountLogin(input: string) {
  const username = input.trim().toLowerCase().replace(/^@/, "");
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    throw new Error("Для никнейма используйте от 3 до 20 латинских букв, цифр или знаков подчёркивания.");
  }
  return username;
}
