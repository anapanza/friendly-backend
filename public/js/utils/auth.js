// public/js/auth.js
const KEY = 'fl_user';

export function saveUser(user) {
  localStorage.setItem(KEY, JSON.stringify(user));
}

export function getUser() {
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : null;
}

export function getUserId() {
  const u = getUser();
  return u?.id ?? null;
}

export function logout() {
  localStorage.removeItem(KEY);
  location.reload();
}
