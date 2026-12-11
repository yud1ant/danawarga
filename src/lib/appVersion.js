// Nomor build = cap waktu build berupa angka (YYYYMMDDHHMMSSmmm), jadi bisa dibandingkan.
// Versi minimal kosong/tidak valid = tidak memaksa update.
export function isBuildOutdated(currentBuild = '', minimumBuild = '') {
  const current = String(currentBuild || '').trim();
  const minimum = String(minimumBuild || '').trim();
  if (!/^\d+$/.test(minimum) || !/^\d+$/.test(current)) return false;
  if (current.length !== minimum.length) return current.length < minimum.length;
  return current < minimum;
}
