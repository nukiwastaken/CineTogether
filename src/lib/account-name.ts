// Firebase email/password uses a reserved, non-deliverable alias.
const domain = "@family.cinetogether.invalid";

export function accountLogin(input: string, register: boolean) {
  const value = input.trim().toLowerCase();
  if (!register && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return value;
  const username = value.replace(/^@/, "");
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    throw new Error("Для никнейма используйте от 3 до 20 латинских букв, цифр или знаков подчёркивания.");
  }
  return username + domain;
}

export function accountHandle(email?: string | null) {
  return email?.endsWith(domain) ? email.slice(0, -domain.length) : undefined;
}

// Older Firestore rules allow one name field. Keep the handle on its own line.
export function profileLabel(name: string, email?: string | null) {
  const username = accountHandle(email);
  const title = name.replace(/[\r\n]+/g, " ").trim();
  const label = username ? title + "\n@" + username : title;
  if (!title || label.length > 80) throw new Error("Сократите имя профиля или заполните его.");
  return label;
}

export function parseLabel(label: string) {
  const [name, handle] = label.split("\n@");
  return { name, username: handle && /^[a-z0-9_]{3,20}$/.test(handle) ? handle : undefined };
}
