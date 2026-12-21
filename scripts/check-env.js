// Evita publicar la web sin base de datos: sin estas variables la app quedaría en modo de demostración.
const fs = require('fs');

const file = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
const missing = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'].filter(
  (name) => !process.env[name] && !new RegExp('^' + name + '=.+', 'm').test(file)
);

if (missing.length) {
  console.error('Faltan variables de entorno: ' + missing.join(', '));
  process.exit(1);
}
