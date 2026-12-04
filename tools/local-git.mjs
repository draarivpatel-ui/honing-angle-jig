#!/usr/bin/env node
/** Minimal local Git object writer/verifier for environments without a git executable.
 * Implements loose blob/tree/commit objects; it is not a general-purpose Git replacement.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gitDir = path.join(root, '.git');
const skipNames = new Set(['.git', 'node_modules']);

function sha1(buffer) {
  return crypto.createHash('sha1').update(buffer).digest('hex');
}

function objectBuffer(type, payload) {
  return Buffer.concat([Buffer.from(`${type} ${payload.length}\0`, 'ascii'), payload]);
}

function objectPath(hash) {
  return path.join(gitDir, 'objects', hash.slice(0, 2), hash.slice(2));
}

export function writeObject(type, payload) {
  const raw = objectBuffer(type, payload);
  const hash = sha1(raw);
  const file = objectPath(hash);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, zlib.deflateSync(raw, { level: 9 }));
  }
  return hash;
}

export function readObject(hash) {
  const raw = zlib.inflateSync(fs.readFileSync(objectPath(hash)));
  const nul = raw.indexOf(0);
  const header = raw.subarray(0, nul).toString('ascii');
  const [type, length] = header.split(' ');
  const payload = raw.subarray(nul + 1);
  if (payload.length !== Number(length)) throw new Error(`corrupt object ${hash}`);
  return { type, payload };
}

function shouldSkip(name) {
  return skipNames.has(name) || name.endsWith('.tmp') || name.endsWith('.log');
}

function treeSort(entries) {
  return entries.sort((a, b) => {
    const ak = a.directory ? `${a.name}/` : a.name;
    const bk = b.directory ? `${b.name}/` : b.name;
    return Buffer.compare(Buffer.from(ak), Buffer.from(bk));
  });
}

export function writeTree(directory = root) {
  const entries = [];
  for (const dirent of fs.readdirSync(directory, { withFileTypes: true })) {
    if (shouldSkip(dirent.name)) continue;
    const full = path.join(directory, dirent.name);
    if (dirent.isDirectory()) {
      const childFiles = fs.readdirSync(full).filter((name) => !shouldSkip(name));
      if (childFiles.length === 0) continue;
      entries.push({ name: dirent.name, mode: '40000', hash: writeTree(full), directory: true });
    } else if (dirent.isFile()) {
      entries.push({ name: dirent.name, mode: '100644', hash: writeObject('blob', fs.readFileSync(full)), directory: false });
    }
  }
  const chunks = [];
  for (const entry of treeSort(entries)) {
    chunks.push(Buffer.from(`${entry.mode} ${entry.name}\0`, 'utf8'));
    chunks.push(Buffer.from(entry.hash, 'hex'));
  }
  return writeObject('tree', Buffer.concat(chunks));
}

function listFiles(directory = root, prefix = '') {
  const out = [];
  for (const dirent of fs.readdirSync(directory, { withFileTypes: true })) {
    if (shouldSkip(dirent.name)) continue;
    const full = path.join(directory, dirent.name);
    const relative = prefix ? `${prefix}/${dirent.name}` : dirent.name;
    if (dirent.isDirectory()) out.push(...listFiles(full, relative));
    else if (dirent.isFile()) out.push({ full, relative });
  }
  return out.sort((a, b) => Buffer.compare(Buffer.from(a.relative), Buffer.from(b.relative)));
}

function statTimeNs(ms) {
  const seconds = Math.floor(ms / 1000);
  return [seconds, Math.max(0, Math.round((ms - seconds * 1000) * 1e6))];
}

export function writeIndex() {
  const files = listFiles();
  const chunks = [];
  const header = Buffer.alloc(12);
  header.write('DIRC', 0, 'ascii');
  header.writeUInt32BE(2, 4);
  header.writeUInt32BE(files.length, 8);
  chunks.push(header);
  const records = [];
  for (const file of files) {
    const data = fs.readFileSync(file.full);
    const hash = writeObject('blob', data);
    const stat = fs.statSync(file.full);
    const pathBytes = Buffer.from(file.relative, 'utf8');
    const fixedLength = 62;
    const padLength = 8 - ((fixedLength + pathBytes.length) % 8);
    const entry = Buffer.alloc(fixedLength + pathBytes.length + padLength);
    let offset = 0;
    const [ctimeSec, ctimeNsec] = statTimeNs(stat.ctimeMs);
    const [mtimeSec, mtimeNsec] = statTimeNs(stat.mtimeMs);
    for (const value of [ctimeSec, ctimeNsec, mtimeSec, mtimeNsec, 0, 0, 0o100644, 0, 0, stat.size]) {
      entry.writeUInt32BE(value >>> 0, offset);
      offset += 4;
    }
    Buffer.from(hash, 'hex').copy(entry, offset);
    offset += 20;
    entry.writeUInt16BE(Math.min(pathBytes.length, 0xfff), offset);
    offset += 2;
    pathBytes.copy(entry, offset);
    chunks.push(entry);
    records.push({ path: file.relative, hash, size: stat.size });
  }
  const withoutChecksum = Buffer.concat(chunks);
  const checksum = Buffer.from(sha1(withoutChecksum), 'hex');
  fs.writeFileSync(path.join(gitDir, 'index'), Buffer.concat([withoutChecksum, checksum]));
  return { entries: records.length, records };
}

export function readIndex() {
  const file = path.join(gitDir, 'index');
  if (!fs.existsSync(file)) return { valid: false, entries: [], reason: 'missing index' };
  const data = fs.readFileSync(file);
  if (data.length < 32 || data.subarray(0, 4).toString('ascii') !== 'DIRC') return { valid: false, entries: [], reason: 'bad signature' };
  const checksum = data.subarray(data.length - 20).toString('hex');
  if (sha1(data.subarray(0, data.length - 20)) !== checksum) return { valid: false, entries: [], reason: 'bad checksum' };
  const count = data.readUInt32BE(8);
  const entries = [];
  let offset = 12;
  for (let i = 0; i < count; i++) {
    const start = offset;
    const hash = data.subarray(offset + 40, offset + 60).toString('hex');
    const flags = data.readUInt16BE(offset + 60);
    const nameLength = flags & 0xfff;
    offset += 62;
    const name = data.subarray(offset, offset + nameLength).toString('utf8');
    offset += nameLength;
    while ((offset - start) % 8 !== 0) offset++;
    entries.push({ path: name, hash });
  }
  return { valid: true, entries };
}

export function initGit() {
  fs.mkdirSync(path.join(gitDir, 'objects', 'info'), { recursive: true });
  fs.mkdirSync(path.join(gitDir, 'objects', 'pack'), { recursive: true });
  fs.mkdirSync(path.join(gitDir, 'refs', 'heads'), { recursive: true });
  fs.mkdirSync(path.join(gitDir, 'refs', 'tags'), { recursive: true });
  fs.mkdirSync(path.join(gitDir, 'info'), { recursive: true });
  fs.writeFileSync(path.join(gitDir, 'HEAD'), 'ref: refs/heads/main\n');
  fs.writeFileSync(path.join(gitDir, 'config'), '[core]\n\trepositoryformatversion = 0\n\tfilemode = false\n\tbare = false\n\tlogallrefupdates = true\n\tsymlinks = false\n\tignorecase = true\n');
  fs.writeFileSync(path.join(gitDir, 'description'), 'HoneSet 25/30 local repository\n');
  fs.writeFileSync(path.join(gitDir, 'info', 'exclude'), '# local excludes\n');
}

function currentHead() {
  const ref = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim().replace(/^ref:\s*/, '');
  const refFile = path.join(gitDir, ref);
  return fs.existsSync(refFile) ? fs.readFileSync(refFile, 'utf8').trim() : null;
}

function writeHead(hash) {
  const ref = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim().replace(/^ref:\s*/, '');
  const refFile = path.join(gitDir, ref);
  fs.mkdirSync(path.dirname(refFile), { recursive: true });
  fs.writeFileSync(refFile, `${hash}\n`);
  const logDir = path.join(gitDir, 'logs', 'refs', 'heads');
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(path.join(gitDir, 'logs', 'HEAD'), '');
  fs.writeFileSync(path.join(logDir, 'main'), '');
}

export function commit(message, author = 'Devin <158243242+devin-ai-integration[bot]@users.noreply.github.com>') {
  if (!fs.existsSync(gitDir)) initGit();
  const tree = writeTree(root);
  const index = writeIndex();
  const parent = currentHead();
  const timestamp = Math.floor(Date.now() / 1000);
  const timezone = '+0000';
  const lines = [`tree ${tree}`];
  if (parent) lines.push(`parent ${parent}`);
  lines.push(`author ${author} ${timestamp} ${timezone}`);
  lines.push(`committer ${author} ${timestamp} ${timezone}`);
  lines.push('', message);
  const hash = writeObject('commit', Buffer.from(`${lines.join('\n')}\n`, 'utf8'));
  writeHead(hash);
  return { commit: hash, tree, parent, indexEntries: index.entries };
}

export function verifyClean() {
  const head = currentHead();
  if (!head) return { clean: false, reason: 'no HEAD commit' };
  const commitObject = readObject(head);
  if (commitObject.type !== 'commit') throw new Error('HEAD does not reference a commit');
  const firstLine = commitObject.payload.toString('utf8').split('\n')[0];
  const committedTree = firstLine.replace(/^tree /, '');
  const workingTree = writeTree(root);
  const index = readIndex();
  const currentRecords = listFiles().map((file) => ({ path: file.relative, hash: writeObject('blob', fs.readFileSync(file.full)) }));
  const indexRecords = index.entries.map(({ path: filePath, hash }) => ({ path: filePath, hash }));
  const indexClean = index.valid && JSON.stringify(indexRecords) === JSON.stringify(currentRecords);
  return { clean: committedTree === workingTree && indexClean, head, committedTree, workingTree, indexClean, indexEntries: indexRecords.length, workingFiles: currentRecords.length };
}

function usage() {
  throw new Error('usage: node tools/local-git.mjs init|commit|head|verify [message]');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const command = process.argv[2];
  if (command === 'init') {
    initGit();
    console.log('initialized local git repository');
  } else if (command === 'commit') {
    const message = process.argv.slice(3).join(' ') || 'Update project';
    console.log(JSON.stringify(commit(message), null, 2));
  } else if (command === 'head') {
    console.log(currentHead() || '');
  } else if (command === 'verify') {
    console.log(JSON.stringify(verifyClean(), null, 2));
  } else {
    usage();
  }
}
