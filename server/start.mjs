// npm run fair: starts the local server and opens the big screen on this computer.
import { exec } from 'node:child_process';
import { createLanServer, lanAddresses } from './lanServer.mjs';

const port = Number(process.env.PORT ?? 8080);
const server = createLanServer({ html: new URL('../dist-offline/index.html', import.meta.url) });

server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `El puerto ${port} ya está en uso. Cierra la otra ventana del servidor.`
      : error,
  );
  process.exit(1);
});

server.listen(port, '0.0.0.0', () => {
  const display = `http://localhost:${port}/?role=display`;
  console.log(`\nCyberShield listo.\n\n  Pantalla grande: ${display}`);
  for (const address of lanAddresses()) {
    console.log(`  Atacante:        http://${address}:${port}/?role=attacker`);
    console.log(`  Defensor:        http://${address}:${port}/?role=defender`);
  }
  console.log('\nDeja esta ventana abierta. Ctrl+C para cerrar.\n');
  if (process.argv.includes('--no-open')) return;
  const open = { win32: 'start ""', darwin: 'open' }[process.platform] ?? 'xdg-open';
  exec(`${open} "${display}"`);
});
