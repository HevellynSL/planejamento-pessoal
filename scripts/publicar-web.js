// ============================================================
// publicar-web.js — Gera o site e publica na Vercel (1 comando)
//
// Como rodar (na pasta do projeto):  node scripts/publicar-web.js
//
// O que ele faz:
// 1) Gera o site na pasta "dist" (npx expo export --platform web)
// 2) Renomeia "dist/assets/node_modules" para "dist/assets/vendor"
//    → A Vercel NÃO envia pastas chamadas "node_modules". Lá ficam
//      a fonte dos ícones das abas, que por isso sumiam no iPhone.
//      O vercel.json redireciona o endereço antigo para o novo.
// 3) Guarda a ligação com o projeto da Vercel (pasta ".vercel"),
//    para não precisar responder as perguntas de novo
// 4) Publica: npx vercel --prod
// ============================================================

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');
const LIGACAO = path.join(DIST, '.vercel'); // criada no 1º deploy
const LIGACAO_GUARDADA = path.join(RAIZ, '.vercel-ligacao');

function rodar(comando, pasta) {
  console.log(`\n▶ ${comando}`);
  execSync(comando, { cwd: pasta, stdio: 'inherit' });
}

// 1) Guarda a ligação com a Vercel antes de o export apagar a pasta dist
if (fs.existsSync(LIGACAO)) {
  fs.rmSync(LIGACAO_GUARDADA, { recursive: true, force: true });
  fs.cpSync(LIGACAO, LIGACAO_GUARDADA, { recursive: true });
}

// 2) Gera o site
rodar('npx expo export --platform web', RAIZ);

// 3) Renomeia a pasta que a Vercel ignoraria
const antiga = path.join(DIST, 'assets', 'node_modules');
const nova = path.join(DIST, 'assets', 'vendor');
if (fs.existsSync(antiga)) {
  fs.rmSync(nova, { recursive: true, force: true });
  fs.renameSync(antiga, nova);
  console.log('\n✓ assets/node_modules → assets/vendor');
}

// 4) Devolve a ligação com a Vercel
if (fs.existsSync(LIGACAO_GUARDADA)) {
  fs.cpSync(LIGACAO_GUARDADA, LIGACAO, { recursive: true });
}

// 5) Publica (pule com: node scripts/publicar-web.js --sem-publicar)
if (process.argv.includes('--sem-publicar')) {
  console.log('\n✓ Site gerado em dist (não publicado).');
} else {
  rodar('npx vercel --prod', DIST);
  console.log('\n✓ Publicado! Abra: https://planejamento-pessoal-liard.vercel.app');
}