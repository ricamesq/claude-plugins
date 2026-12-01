// Confere se o vídeo gerado tem trilha de áudio, sem depender do FFmpeg. Percorre a estrutura do MP4 (caixas
// moov > trak > mdia > hdlr), lendo só os cabeçalhos, e procura uma trilha do tipo "soun" com amostras (stsz).
// Sai com código 1 e uma mensagem clara se o vídeo estiver mudo ou se o arquivo não for um MP4 válido.
// Limite: confirma que a trilha existe, não que o som é audível nem que está sincronizado.
// Uso: node confere-audio.mjs saida/aula.mp4   (o npm run video já chama isto no fim)
import {closeSync, fstatSync, openSync, readSync} from 'node:fs';

const arquivo = process.argv[2] ?? 'saida/aula.mp4';
const CONTEINERES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

const fd = openSync(arquivo, 'r');
const tamanhoArquivo = fstatSync(fd).size;
const le = (pos, n) => {
	const b = Buffer.alloc(n);
	if (readSync(fd, b, 0, n, pos) !== n) throw new Error('arquivo truncado');
	return b;
};

// lista as caixas entre ini e fim; falha se algum tamanho sair dos limites
const caixas = (ini, fim) => {
	const lista = [];
	let pos = ini;
	while (pos + 8 <= fim) {
		const h = le(pos, 8);
		let tam = h.readUInt32BE(0), cab = 8;
		const tipo = h.toString('latin1', 4, 8);
		if (tam === 1) { tam = Number(le(pos + 8, 8).readBigUInt64BE(0)); cab = 16; }
		else if (tam === 0) tam = fim - pos;
		if (tam < cab || pos + tam > fim) throw new Error(`caixa ${JSON.stringify(tipo)} com tamanho inválido`);
		lista.push({tipo, ini: pos + cab, fim: pos + tam});
		pos += tam;
	}
	return lista;
};

// numa trilha: tipo do handler e número de amostras declarado
const trilha = (trak) => {
	let handler = null, amostras = 0;
	const desce = (c) => {
		for (const x of caixas(c.ini, c.fim)) {
			if (x.tipo === 'hdlr' && x.fim - x.ini >= 12) handler = le(x.ini + 8, 4).toString('latin1');
			else if (x.tipo === 'stsz' && x.fim - x.ini >= 12) amostras = le(x.ini + 8, 4).readUInt32BE(0);
			else if (CONTEINERES.has(x.tipo)) desce(x);
		}
	};
	desce(trak);
	return {handler, amostras};
};

let temSom = false, erro = null;
try {
	const moov = caixas(0, tamanhoArquivo).find((c) => c.tipo === 'moov');
	if (!moov) throw new Error('não há caixa moov');
	temSom = caixas(moov.ini, moov.fim).filter((c) => c.tipo === 'trak').map(trilha)
		.some((t) => t.handler === 'soun' && t.amostras > 0);
} catch (e) {
	erro = e.message;
} finally {
	closeSync(fd);
}
if (erro) {
	console.error(`O arquivo ${arquivo} não parece um MP4 válido (${erro}). Gere o vídeo de novo.`);
	process.exit(1);
}
if (!temSom) {
	console.error(`O vídeo ${arquivo} saiu sem áudio. Rode npm run narracao (ou ponha a narração gravada) e gere de novo.`);
	process.exit(1);
}
console.log(`Conferido: ${arquivo} tem trilha de áudio.`);
