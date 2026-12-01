// Narração automática e gratuita, com a voz do próprio computador: a primeira voz pt-BR instalada no Windows
// (em geral Microsoft Maria). No Mac o caminho existe (comando say), mas ainda não foi testado. Para cada cena com
// legenda, grava um WAV, põe o campo "audio" na cena e ajusta "duracao" para caber a fala (duração do áudio mais uma
// pausa), sem encurtar a cena antes do último elemento que entra nela. Não precisa de internet nem de chave.
//
// Tudo é gerado numa pasta de rascunho; só quando todas as cenas dão certo o roteiro e os áudios são trocados.
// Antes da troca, o roteiro e a pasta public/narracao atuais vão para narracoes-anteriores/<data>-<código>/, de onde
// podem ser devolvidos copiando de volta. Se a troca falhar no meio, o que já foi trocado é desfeito.
// Uma trava impede duas narrações ao mesmo tempo no mesmo projeto.
//
// Uso: npm run narracao   (depois, npm run video)
import {execFileSync} from 'node:child_process';
import {
	copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import {join} from 'node:path';

const PAUSA = 0.8; // segundos de silêncio depois de cada fala
const ROTEIRO = join('public', 'roteiro.json');
const PASTA = join('public', 'narracao');
const ANTERIORES = 'narracoes-anteriores'; // fora de public/, para não entrar no vídeo
const TRAVA = '.narracao-em-andamento';

// erro com mensagem para o aluno: sai com código próprio depois de limpar o rascunho
class Aviso extends Error { constructor(msg, codigo = 2) { super(msg); this.codigo = codigo; } }
const sai = (msg, codigo = 2) => { throw new Aviso(msg, codigo); };

const textoDaCena = (c) =>
	c.legenda_trechos?.length ? c.legenda_trechos.map((t) => t.texto).join(' ') : (c.legenda ?? '').trim();

// último instante em que algum elemento entra na cena (a cena não pode terminar antes dele)
const ultimoElemento = (c) => Math.max(0, ...['rotulos', 'linhas', 'barras', 'itens', 'legenda_trechos']
	.flatMap((k) => (c[k] ?? []).map((e) => Number(e.em) || 0)), Number(c.destaque?.em) || 0);

// duração de um WAV PCM lida do cabeçalho, com conferência de tamanho
const duracaoWav = (arquivo) => {
	const b = readFileSync(arquivo);
	if (b.length < 44 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') {
		throw new Error('arquivo de áudio inválido: ' + arquivo);
	}
	let pos = 12, taxa = 0;
	while (pos + 8 <= b.length) {
		const id = b.toString('ascii', pos, pos + 4), tam = b.readUInt32LE(pos + 4);
		if (id === 'fmt ') taxa = b.readUInt32LE(pos + 16);
		if (id === 'data') {
			if (!(taxa > 0) || pos + 8 + tam > b.length) throw new Error('áudio incompleto: ' + arquivo);
			return tam / taxa;
		}
		pos += 8 + tam + (tam % 2);
	}
	throw new Error('áudio sem dados: ' + arquivo);
};

// o texto vai sempre por arquivo, numa pasta temporária exclusiva desta execução, nunca pela linha de comando
const falaWindows = (texto, saida, tmp) => {
	const txt = join(tmp, 'texto.txt');
	writeFileSync(txt, texto, 'utf8');
	const ps = [
		'Add-Type -AssemblyName System.Speech',
		'$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
		'$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq "pt-BR" } | Select-Object -First 1',
		'if (-not $v) { exit 3 }',
		'$s.SelectVoice($v.VoiceInfo.Name)',
		'$s.SetOutputToWaveFile($env:NARRA_SAIDA)',
		'$s.Speak([IO.File]::ReadAllText($env:NARRA_TEXTO, [Text.Encoding]::UTF8))',
		'$s.Dispose()',
	].join('; ');
	try {
		execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps],
			{env: {...process.env, NARRA_TEXTO: txt, NARRA_SAIDA: saida}, stdio: ['ignore', 'ignore', 'pipe']});
	} catch (e) {
		if (e.status === 3) {
			sai('Este Windows não tem voz em português do Brasil. Instale em Configurações, Hora e idioma, Fala, ' +
				'Gerenciar vozes, Português (Brasil), e rode de novo.', 3);
		}
		throw e;
	}
};

// caminho do Mac: escrito conforme a documentação do comando say, ainda não testado em um Mac
let vozMac = null;
const falaMac = (texto, saida, tmp) => {
	if (vozMac === null) {
		const lista = execFileSync('say', ['-v', '?'], {encoding: 'utf8'});
		const linha = lista.split('\n').find((l) => /\bpt[_-]BR\b/.test(l));
		if (!linha) {
			sai('Este Mac não tem voz em português do Brasil. Instale em Ajustes do Sistema, Acessibilidade, ' +
				'Conteúdo Falado, Voz do Sistema, Gerenciar Vozes, Português (Brasil), e rode de novo.', 3);
		}
		vozMac = linha.split(/\s{2,}|\s+pt[_-]BR/)[0].trim();
	}
	const txt = join(tmp, 'texto.txt');
	writeFileSync(txt, texto, 'utf8');
	execFileSync('say', ['-v', vozMac, '--file-format=WAVE', '--data-format=LEI16@22050', '-o', saida, '-f', txt],
		{stdio: ['ignore', 'ignore', 'pipe']});
};

const fala = process.platform === 'win32' ? falaWindows : process.platform === 'darwin' ? falaMac : null;
if (!fala) {
	console.error('A narração automática foi testada no Windows (no Mac existe, mas ainda não foi testada). ' +
		'Neste sistema, grave a própria voz.');
	process.exit(2);
}

// alguns editores gravam o JSON com BOM no começo; ele é ignorado
const roteiro = JSON.parse(readFileSync(ROTEIRO, 'utf8').replace(/^﻿/, ''));
if (roteiro.narracao) {
	console.error('O roteiro já tem uma narração gravada ("narracao"). Tire esse campo para usar a automática.');
	process.exit(2);
}
if (!Array.isArray(roteiro.cenas) || roteiro.cenas.length === 0) {
	console.error('O roteiro não tem a lista "cenas".');
	process.exit(2);
}

// trava: mkdir falha se a pasta já existe, então só uma execução passa daqui
try {
	mkdirSync(TRAVA);
} catch (e) {
	if (e.code !== 'EEXIST') throw e;
	console.error(`Já há uma narração em andamento neste projeto. Se não houver (por exemplo, o computador desligou ` +
		`no meio), apague a pasta ${TRAVA} e rode de novo.`);
	process.exit(2);
}

let tmp = null;
try {
	tmp = mkdtempSync('.narracao-rascunho-');
	const novas = join(tmp, 'narracao');
	mkdirSync(novas);
	let total = 0;
	const cenas = roteiro.cenas.map((c, i) => {
		const n = {...c};
		const texto = textoDaCena(n);
		if (!texto) {
			if (!(Number(n.duracao) > 0)) {
				sai(`A cena ${i + 1} não tem legenda nem "duracao". Ponha a legenda ou a duração em segundos.`);
			}
			delete n.audio;
			total += Number(n.duracao);
			return n;
		}
		const nome = `cena-${String(i + 1).padStart(2, '0')}.wav`;
		fala(texto, join(novas, nome), tmp);
		const segundos = duracaoWav(join(novas, nome));
		const minimo = Math.max(Number(n.duracao_minima) || 0, ultimoElemento(n) + 1);
		n.audio = `narracao/${nome}`;
		n.duracao = Math.max(minimo, Math.ceil((segundos + PAUSA) * 10 - 1e-6) / 10);
		total += n.duracao;
		console.log(`cena ${i + 1}: ${segundos.toFixed(1)} s de fala, cena com ${n.duracao} s`);
		return n;
	});
	const novoRoteiro = join(tmp, 'roteiro.json');
	writeFileSync(novoRoteiro, JSON.stringify({...roteiro, cenas}, null, '\t') + '\n', 'utf8');

	// tudo deu certo: guarda roteiro e áudios atuais numa pasta exclusiva e troca
	mkdirSync(ANTERIORES, {recursive: true});
	const d = new Date(), z = (n) => String(n).padStart(2, '0');
	const agora = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
	const copia = mkdtempSync(join(ANTERIORES, `${agora}-`));
	copyFileSync(ROTEIRO, join(copia, 'roteiro.json'));
	let guardada = false, trocada = false;
	try {
		if (existsSync(PASTA)) { renameSync(PASTA, join(copia, 'narracao')); guardada = true; }
		renameSync(novas, PASTA); trocada = true;
		renameSync(novoRoteiro, ROTEIRO);
	} catch (e) {
		let desfeito = true;
		try {
			if (trocada) renameSync(PASTA, novas);
			if (guardada) renameSync(join(copia, 'narracao'), PASTA);
			rmSync(copia, {recursive: true, force: true}); // nada mudou: a cópia não é necessária
		} catch { desfeito = false; }
		sai(desfeito
			? `Não foi possível trocar os arquivos (${e.code ?? e.message}); nada mudou. Feche programas que estejam ` +
				'usando a pasta public/narracao (player, sincronização de nuvem) e rode de novo.'
			: `A troca falhou no meio (${e.code ?? e.message}). O roteiro e os áudios anteriores estão em ${copia}: ` +
				'copie roteiro.json para public/ e a pasta narracao para public/ para voltar ao estado anterior.', 4);
	}
	console.log(`Narração pronta: ${total.toFixed(1)} s de vídeo. Roteiro e áudios anteriores em ${copia}. ` +
		'Agora gere o vídeo com npm run video.');
} catch (e) {
	if (!(e instanceof Aviso)) throw e;
	console.error(e.message);
	process.exitCode = e.codigo;
} finally {
	if (tmp) rmSync(tmp, {recursive: true, force: true});
	rmSync(TRAVA, {recursive: true, force: true});
}
