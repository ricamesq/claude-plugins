// Narração automática e gratuita, com a voz do próprio computador: Microsoft Maria (pt-BR) no Windows,
// Luciana no Mac. Para cada cena com legenda, grava public/narracao/cena-NN.wav, põe o campo "audio" na cena
// e ajusta "duracao" para caber a fala (duração do áudio mais uma pausa). Não precisa de internet nem de chave.
//
// Uso: npm run narracao   (depois, npm run video)
// O roteiro original fica guardado em public/roteiro.antes-da-narracao.json na primeira vez.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const PAUSA = 0.8; // segundos de silêncio depois de cada fala
const ROTEIRO = join('public', 'roteiro.json');
const PASTA = join('public', 'narracao');

const textoDaCena = (c) =>
	c.legenda_trechos?.length ? c.legenda_trechos.map((t) => t.texto).join(' ') : (c.legenda ?? '').trim();

// duração de um WAV PCM lida do cabeçalho: tamanho do bloco de dados dividido pelos bytes por segundo
const duracaoWav = (arquivo) => {
	const b = readFileSync(arquivo);
	let pos = 12, taxa = 0;
	while (pos + 8 <= b.length) {
		const id = b.toString('ascii', pos, pos + 4), tam = b.readUInt32LE(pos + 4);
		if (id === 'fmt ') taxa = b.readUInt32LE(pos + 16);
		if (id === 'data') return tam / taxa;
		pos += 8 + tam + (tam % 2);
	}
	throw new Error('não consegui ler a duração de ' + arquivo);
};

const falaWindows = (texto, saida) => {
	const txt = join(tmpdir(), 'narra-texto.txt');
	writeFileSync(txt, texto, 'utf8');
	const ps = [
		'Add-Type -AssemblyName System.Speech',
		'$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
		'$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq "pt-BR" } | Select-Object -First 1',
		'if (-not $v) { Write-Error "Nenhuma voz pt-BR instalada no Windows"; exit 3 }',
		'$s.SelectVoice($v.VoiceInfo.Name)',
		'$s.SetOutputToWaveFile($env:NARRA_SAIDA)',
		'$s.Speak([IO.File]::ReadAllText($env:NARRA_TEXTO, [Text.Encoding]::UTF8))',
		'$s.Dispose()',
	].join('; ');
	execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps],
		{env: {...process.env, NARRA_TEXTO: txt, NARRA_SAIDA: saida}, stdio: ['ignore', 'ignore', 'inherit']});
	unlinkSync(txt);
};

const falaMac = (texto, saida) => {
	execFileSync('say', ['-v', 'Luciana', '--file-format=WAVE', '--data-format=LEI16@22050', '-o', saida, texto],
		{stdio: ['ignore', 'ignore', 'inherit']});
};

const fala = process.platform === 'win32' ? falaWindows : process.platform === 'darwin' ? falaMac : null;
if (!fala) {
	console.error('A narração automática funciona no Windows e no Mac. Neste sistema, grave a própria voz.');
	process.exit(2);
}

const backup = join('public', 'roteiro.antes-da-narracao.json');
if (!existsSync(backup)) copyFileSync(ROTEIRO, backup);
const roteiro = JSON.parse(readFileSync(ROTEIRO, 'utf8'));
if (roteiro.narracao) {
	console.error('O roteiro já tem uma narração gravada ("narracao"). Tire esse campo para usar a automática.');
	process.exit(2);
}
mkdirSync(PASTA, {recursive: true});

let total = 0;
roteiro.cenas.forEach((c, i) => {
	const texto = textoDaCena(c);
	if (!texto) { delete c.audio; total += c.duracao; return; }
	const nome = `cena-${String(i + 1).padStart(2, '0')}.wav`;
	fala(texto, join(PASTA, nome));
	const segundos = duracaoWav(join(PASTA, nome));
	c.audio = `narracao/${nome}`;
	c.duracao = Math.max(c.duracao_minima ?? 0, Math.ceil((segundos + PAUSA) * 10) / 10);
	total += c.duracao;
	console.log(`cena ${i + 1}: ${segundos.toFixed(1)} s de fala, cena com ${c.duracao} s`);
});
writeFileSync(ROTEIRO, JSON.stringify(roteiro, null, '\t') + '\n', 'utf8');
console.log(`Narração pronta: ${total.toFixed(1)} s de vídeo. Agora gere o vídeo com npm run video.`);
