#!/usr/bin/env node
/**
 * Generate Russian voiceovers and normalized word timestamps via HeyGen v3 TTS API
 * using Максим Т -- 2 private voice. Reads API key from macOS Keychain at runtime.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = resolve(__dirname, 'audio');
const VOICE_ID = 'd73aefcdb04349ce9d4bff99cae05717';
const ENDPOINT = 'https://api.heygen.com/v3/voices/speech';

const SCRIPTS = {
  'ru-01-tmv-hub':
    'Большинство сервисных центров до сих пор ведут заказы в чатах и блокнотах. Вот как это работает в нашей системе. Мастер закончил замену дисплея Айфон 15 и одним кликом переводит заказ 1842 в статус готов. Запчасть сама списывается со склада, чистая маржа обновляется сразу, а клиент получает сообщение в Телеграм. Без лишних звонков. Сделано в ТМВ Лабс.',
  'ru-02-valyx':
    'Кабинет Вайлдберриз любит показывать оборот, но эта цифра скрывает, где реально утекают деньги. В Валикс мы собираем продажи, комиссии, хранение, логистику и рекламу по каждому товару. Открываем карточку и видим чистую прибыль после всех списаний. Здесь реклама съедает всю маржу на дешёвых кабелях. Один клик ставит кампанию на паузу до слива бюджета. Сделано в ТМВ Лабс.',
  'ru-03-ai-bot':
    'Покупатель пишет по объявлению на Авито в три двенадцать ночи и спрашивает про наличие и рассрочку. Если ответить утром, клиент уже уйдёт к конкурентам. Смотрите, как с этим справляется наш ИИ-агент. Он проверяет актуальный прайс поставщика, подтверждает наличие Айфон 15, отвечает про рассрочку за четыре секунды и отправляет готовую заявку прямо в Телеграм. Сделано в ТМВ Лабс.',
};

const REPLACEMENTS = [
  [/Айфон/gi, 'iPhone'],
  [/Телеграм/gi, 'Telegram'],
  [/Валикс/gi, 'Valyx'],
  [/Вайлдберриз/gi, 'Wildberries'],
  [/ТМВ/gi, 'TMV'],
  [/Лабс/gi, 'Labs'],
];

function normalizeText(value) {
  let out = String(value);
  for (const [pattern, replacement] of REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function normalizeWordTimestamps(raw) {
  if (!Array.isArray(raw)) {
    throw new Error(`Unexpected word_timestamps type: ${typeof raw}`);
  }
  return raw.map((item) => {
    const word = String(item.word ?? '');
    if (word === '<start>' || word === '<end>') {
      return { start: Number(item.start ?? 0), end: Number(item.end ?? 0), word };
    }
    return {
      start: Number(item.start ?? 0),
      end: Number(item.end ?? 0),
      word: normalizeText(word),
    };
  });
}

function readApiKey() {
  const key = execFileSync(
    'security',
    ['find-generic-password', '-s', 'heygen-news', '-a', 'api', '-w'],
    { encoding: 'utf8' },
  ).trim();
  if (!key) {
    throw new Error('HeyGen API key not found in macOS Keychain (heygen-news/api)');
  }
  return key;
}

async function generateOne(slug, ttsText, apiKey) {
  console.log(`[${slug}] Requesting HeyGen TTS...`);
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'X-Api-Key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      voice_id: VOICE_ID,
      text: ttsText,
      language: 'ru',
      speed: 1.0,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`[${slug}] HeyGen API HTTP ${res.status}: ${errText.slice(0, 400)}`);
  }

  const payload = await res.json();
  const data = payload?.data ?? payload;
  const audioUrl = data?.audio_url;
  const rawTimestamps = data?.word_timestamps;

  if (!audioUrl) {
    throw new Error(`[${slug}] Missing audio_url in response keys: ${Object.keys(data || {}).join(', ')}`);
  }
  if (!Array.isArray(rawTimestamps)) {
    throw new Error(`[${slug}] Missing word_timestamps in response keys: ${Object.keys(data || {}).join(', ')}`);
  }

  const audioRes = await fetch(audioUrl);
  if (!audioRes.ok) {
    throw new Error(`[${slug}] Failed downloading audio HTTP ${audioRes.status}`);
  }
  const contentType = audioRes.headers.get('content-type') || '';
  const buf = Buffer.from(await audioRes.arrayBuffer());

  mkdirSync(AUDIO_DIR, { recursive: true });
  const mp3Path = join(AUDIO_DIR, `${slug}.mp3`);
  const jsonPath = join(AUDIO_DIR, `${slug}.words.json`);

  const isMp3 =
    contentType.includes('mpeg') ||
    contentType.includes('mp3') ||
    audioUrl.toLowerCase().includes('.mp3') ||
    (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);

  if (isMp3) {
    writeFileSync(mp3Path, buf);
  } else {
    const tmpPath = join(AUDIO_DIR, `${slug}.raw.tmp`);
    writeFileSync(tmpPath, buf);
    try {
      execFileSync('ffmpeg', [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        tmpPath,
        '-codec:a',
        'libmp3lame',
        '-q:a',
        '2',
        mp3Path,
      ]);
    } finally {
      try {
        unlinkSync(tmpPath);
      } catch {}
    }
  }

  const normalizedTimestamps = normalizeWordTimestamps(rawTimestamps);
  const wordsOnly = normalizedTimestamps.filter((w) => w.word !== '<start>' && w.word !== '<end>');
  const lastEnd = wordsOnly.length ? wordsOnly[wordsOnly.length - 1].end : 0;

  writeFileSync(
    jsonPath,
    JSON.stringify(
      {
        text: normalizeText(ttsText),
        tts_text: ttsText,
        voice_id: VOICE_ID,
        language: 'ru',
        word_timestamps: normalizedTimestamps,
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );

  console.log(
    `[${slug}] Saved ${mp3Path} (${(buf.length / 1024).toFixed(1)} KiB, ct=${contentType || 'n/a'}) and ${jsonPath} (${wordsOnly.length} words, last_end=${lastEnd.toFixed(2)}s)`,
  );
}

async function main() {
  const requested = process.argv.slice(2);
  const slugs = requested.length ? requested : Object.keys(SCRIPTS);
  for (const slug of slugs) {
    if (!SCRIPTS[slug]) {
      throw new Error(`Unknown slug: ${slug}`);
    }
  }

  const apiKey = readApiKey();
  for (const slug of slugs) {
    await generateOne(slug, SCRIPTS[slug], apiKey);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
