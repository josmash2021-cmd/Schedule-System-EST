const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..', '..');
const publicDir = path.resolve(__dirname, '..', 'public');

const itemsToCopy = [
  'index.html',
  'products.html',
  'macbook-air-13.html',
  // MACBOOKS_NUEVAS_INICIO
  'macbook-air-2019.html',
  'macbook-air-2020.html',
  'macbook-air-2022.html',
  'macbook-air-2023.html',
  'macbook-air-2024.html',
  'macbook-air-2025.html',
  'macbook-air-2026.html',
  'macbook-pro-14-touch-2026.html',
  'macbook-pro-16-touch-2026.html',
  'macbook-pro-2022.html',
  'macbook-pro-2023.html',
  'macbook-pro-2024.html',
  'macbook-pro-2025.html',
  'macbook-pro-2026.html',
  // MACBOOKS_NUEVAS_FIN
  'macbook-pro-2020.html',
  'macbook-pro-2019.html',
  'macbook-neo-2026.html',
  'ipad-air-1.html',
  // IPADS_NUEVAS_INICIO
  'ipad-7-2019.html',
  'ipad-8-2020.html',
  'ipad-9-2021.html',
  'ipad-air-4-2020.html',
  'ipad-air-5-2022.html',
  'ipad-air-m2-2024.html',
  'ipad-air-m3-2025.html',
  'ipad-air-m4-2026.html',
  'ipad-pro-m1-2021.html',
  'ipad-pro-m2-2022.html',
  'ipad-pro-m4-2024.html',
  'ipad-pro-m5-2025.html',
  // IPADS_NUEVAS_FIN
  'ipad-10-2022.html',
  'ipad-2025-a16.html',
  'hp-15-i5-13.html',
  'hp-15-pentium.html',
  'victus-gaming.html',
  'alienware-16-aurora.html',
  'iphone-15-pro.html',
  'airpods-max-pink.html',
  'cart.html',
  'success.html',
  'track.html',
  'book-appointment.html',
  'terms.html',
  'repair-terms.html',
  'privacy.html',
  'reviews.html',
  'assets',
  'qr-cita.png',
  'logo.jpg',
];

function rmrf(target) {
  if (!fs.existsSync(target)) return;
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(target)) {
      rmrf(path.join(target, entry));
    }
    fs.rmdirSync(target);
  } else {
    fs.unlinkSync(target);
  }
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

const missing = itemsToCopy.filter(item => !fs.existsSync(path.join(repoRoot, item)));
if (missing.length) {
  console.warn(`Archivos fuente no encontrados en ${repoRoot}. Posiblemente estamos en el contenedor de Railway.`);
  console.warn(`Faltantes: ${missing.join(', ')}`);
  console.log('Se conserva server/public/ tal como está (si existe).');
  process.exit(0);
}

console.log('Limpiando server/public/...');
rmrf(publicDir);

for (const item of itemsToCopy) {
  const src = path.join(repoRoot, item);
  const dest = path.join(publicDir, item);
  copyRecursive(src, dest);
  console.log(`Copiado: ${item}`);
}

console.log('Frontend copiado a server/public/');
