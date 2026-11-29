'use strict';

// Databáze titulků uložených v cache: ke kterému titulu (IMDb, sezóna/díl) a ripu (release) patří.
// Primárně soubor na disku (DATA_DIR, trvalé úložiště /app/data). Tytéž údaje jdou i do metadat
// souboru titulků na R2 (subs/<id>.srt), takže se databáze dá z R2 kdykoli znovu sestavit.

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'subindex.json');
const SAVE_DELAY = 2000;

let db = {};
let timer = null;
let diskOk = true;

function load() {
  try {
    db = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {};
    console.log(`[Databáze titulků] Načteno z disku: ${Object.keys(db).length} záznamů`);
  } catch (e) {
    if (e.code !== 'ENOENT') console.log(`[Databáze titulků] Soubor nejde přečíst: ${e.message}`);
    db = {};
  }
}

function writeNow() {
  timer = null;
  if (!diskOk) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, FILE);
  } catch (e) {
    diskOk = false;
    console.log(`[Databáze titulků] Nejde zapisovat na disk (${DATA_DIR}): ${e.message} – údaje zůstanou jen v metadatech na R2`);
  }
}

function scheduleWrite() {
  if (timer) return;
  timer = setTimeout(writeNow, SAVE_DELAY);
  timer.unref?.();
}

// Jen vyplněné hodnoty
function compact(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && v !== '') out[k] = v;
  return out;
}

function has(cacheId) {
  return Object.prototype.hasOwnProperty.call(db, String(cacheId));
}

function get(cacheId) {
  return db[String(cacheId)] || null;
}

// Uloží / doplní záznam (nové hodnoty přepíšou staré jen když jsou vyplněné)
function set(cacheId, info) {
  const k = String(cacheId);
  db[k] = { ...(db[k] || {}), ...compact(info), id: k };
  scheduleWrite();
  return db[k];
}

// Všechny titulky v cache k titulu (u seriálu k dílu)
function findByImdb(imdb, season = null, episode = null) {
  return Object.values(db).filter(r => r.imdb === imdb
    && (season == null || (r.season === season && r.episode === episode)));
}

function flush() {
  if (timer) { clearTimeout(timer); writeNow(); }
}

function size() {
  return Object.keys(db).length;
}

module.exports = { load, has, get, set, findByImdb, flush, size };
