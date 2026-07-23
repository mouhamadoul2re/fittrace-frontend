const DEVICE_ID_KEY = 'ft_device_id';

/**
 * Identifiant unique de cet appareil, persisté en local storage (contrairement au token qui vit en
 * sessionStorage) — sert à lier un code PIN de connexion rapide à cet appareil précis.
 */
export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getDeviceId(): string | null {
  return localStorage.getItem(DEVICE_ID_KEY);
}

export function clearDeviceId() {
  localStorage.removeItem(DEVICE_ID_KEY);
}
