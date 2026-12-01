// Confere se o vídeo gerado tem trilha de áudio, sem depender do FFmpeg: procura no MP4 uma trilha cujo tipo
// (caixa hdlr) seja "soun". Sai com código 1 e uma mensagem clara se o vídeo estiver mudo.
// Uso: node confere-audio.mjs saida/aula.mp4   (o npm run video já chama isto no fim)
import {readFileSync} from 'node:fs';

const arquivo = process.argv[2] ?? 'saida/aula.mp4';
const b = readFileSync(arquivo);
let temSom = false;
for (let i = b.indexOf('hdlr'); i !== -1; i = b.indexOf('hdlr', i + 4)) {
	if (b.toString('ascii', i + 12, i + 16) === 'soun') { temSom = true; break; }
}
if (!temSom) {
	console.error(`O vídeo ${arquivo} saiu sem áudio. Rode npm run narracao (ou ponha a narração gravada) e gere de novo.`);
	process.exit(1);
}
console.log(`Conferido: ${arquivo} tem trilha de áudio.`);
