/* Technical vocabulary quiz — English ⇄ Vietnamese
 * Plain JavaScript, no build step. Data: words.js (built-in) + words imported
 * in the browser (saved in localStorage).
 */
(function () {
  'use strict';

  // ---------- storage ----------
  var LS = { custom: 'tvq.custom.v1', stats: 'tvq.stats.v1', settings: 'tvq.settings.v1' };
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    }
  };

  var $ = function (id) { return document.getElementById(id); };
  var keyOf = function (en) { return String(en || '').trim().toLowerCase().replace(/\s+/g, ' '); };
  var FIELDS = ['en', 'ipa', 'vi', 'exEn', 'exVi'];

  var custom = store.get(LS.custom, []);
  var stats = store.get(LS.stats, {});
  var settings = Object.assign({ mode: 'en-vi', len: 20 }, store.get(LS.settings, {}));
  var words = [];
  var byKey = new Map();

  function buildWords() {
    var map = new Map();
    (window.BUILTIN_WORDS || []).forEach(function (w) {
      map.set(keyOf(w.en), Object.assign({}, w, { src: 'built-in' }));
    });
    custom.forEach(function (w) {
      var k = keyOf(w.en);
      var base = map.get(k) || {};
      map.set(k, Object.assign({}, base, clean(w), { src: 'imported' }));
    });
    words = Array.from(map.values()).filter(function (w) { return w.en && w.vi; });
    byKey = new Map();
    words.forEach(function (w) { w.key = keyOf(w.en); byKey.set(w.key, w); });
    $('wordCount').textContent = '(' + words.length + ' words)';
  }

  function clean(w) {
    var o = {};
    FIELDS.forEach(function (f) { var v = String(w[f] == null ? '' : w[f]).trim(); if (v) o[f] = v; });
    return o;
  }

  // ---------- text helpers ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  function plain(s) { return String(s || '').replace(/[{}]/g, ''); }

  // "Leakage / Seepage", "BOQ (Bill of quantities)", "Thúc đẩy, đẩy nhanh tiến độ"
  function variants(term) {
    var t = String(term || '');
    var out = [];
    var m = t.match(/\(([^)]+)\)/);
    if (m) out.push(m[1].trim());
    var noParen = t.replace(/\([^)]*\)/g, ' ').trim();
    out.push(noParen);
    noParen.split(/[,/;]/).forEach(function (p) { p = p.trim(); if (p.length > 1) out.push(p); });
    return out.filter(Boolean).sort(function (a, b) { return b.length - a.length; });
  }

  function highlight(sentence, term) {
    if (!sentence) return '';
    if (/\{[^}]+\}/.test(sentence)) {
      return esc(sentence).replace(/\{([^}]+)\}/g, '<mark>$1</mark>');
    }
    var s = esc(sentence);
    var vs = variants(term);
    for (var i = 0; i < vs.length; i++) {
      var re = new RegExp('(' + escRe(esc(vs[i])) + ')', 'iu');
      if (re.test(s)) return s.replace(re, '<mark>$1</mark>');
    }
    return s;
  }

  function viParts(s) {
    return String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ')
      .split(/[,/;]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function enNorm(s) {
    return String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]+/g, ' ')
      .split(/\s+/).filter(Boolean).map(function (w) { return w.replace(/s$/, ''); }).join(' ');
  }
  // Two words "conflict" if one could be a correct answer for the other.
  function conflicts(a, b) {
    if (a.key === b.key || enNorm(a.en) === enNorm(b.en)) return true;
    var pa = viParts(a.vi), pb = viParts(b.vi);
    return pa.some(function (x) { return pb.indexOf(x) !== -1; });
  }

  var STOP = { the: 1, and: 1, for: 1, of: 1, with: 1, between: 1 };
  function simTokens(w, side) {
    if (side === 'vi') {
      var syl = plain(viParts(w.vi)[0] || '').split(/\s+/);
      return syl.length >= 2 ? [syl[0] + ' ' + syl[1]] : [];
    }
    return w.en.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[^a-z]+/)
      .filter(function (t) { return t.length >= 4 && !STOP[t]; });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickOne(a) { return a[Math.floor(Math.random() * a.length)]; }

  // Pick 2 wrong options: one that looks similar (shares a word) when possible, one random.
  function distractors(word, side) {
    var pool = words.filter(function (w) { return !conflicts(w, word); });
    var chosen = [];
    var tokens = simTokens(word, side);
    var similar = pool.filter(function (w) {
      var t = simTokens(w, side);
      return t.some(function (x) { return tokens.indexOf(x) !== -1; });
    });
    if (similar.length && Math.random() < 0.75) chosen.push(pickOne(similar));
    var guard = 0;
    while (chosen.length < 2 && guard++ < 200 && pool.length) {
      var c = pickOne(pool);
      if (chosen.every(function (x) { return !conflicts(x, c); })) chosen.push(c);
    }
    return chosen;
  }

  // Leitner-style weighting: missed words come back more often.
  var LEVEL_W = [3, 2, 1.4, 1, 0.7, 0.5];
  function weightOf(w) {
    var s = stats[w.key];
    if (!s) return 1.6;
    return LEVEL_W[Math.min(s.lvl || 0, LEVEL_W.length - 1)];
  }
  function pickWord(pool, exclude) {
    var list = pool.filter(function (w) { return exclude.indexOf(w.key) === -1; });
    if (!list.length) list = pool;
    var total = 0;
    var ws = list.map(function (w) { var x = weightOf(w); total += x; return x; });
    var r = Math.random() * total;
    for (var i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }

  // ---------- speech ----------
  var canSpeak = 'speechSynthesis' in window;
  function speak(text, lang) {
    if (!canSpeak) return;
    try {
      var u = new SpeechSynthesisUtterance(String(text).replace(/\([^)]*\)/g, '').replace(/\//g, ', ').trim());
      u.lang = lang; u.rate = 0.9;
      var v = speechSynthesis.getVoices().filter(function (x) {
        return x.lang && x.lang.toLowerCase().indexOf(lang.slice(0, 2)) === 0;
      })[0];
      if (v) u.voice = v;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  // ---------- quiz state ----------
  var round = null;

  function newRound(pool) {
    var isRetry = !!pool;
    pool = pool || words;
    var len = isRetry ? pool.length : Math.min(settings.len, words.length);
    round = { pool: pool, len: len, i: 0, results: [], asked: [], q: null };
    $('summary').hidden = true;
    $('quiz').hidden = false;
    nextQuestion();
  }

  function pickDir() {
    if (settings.mode === 'mixed') return Math.random() < 0.5 ? 'en-vi' : 'vi-en';
    return settings.mode;
  }

  function nextQuestion(sameWord) {
    if (words.length < 3) { renderEmpty(); return; }
    var word = sameWord || pickWord(round.pool, round.asked);
    var dir = pickDir();
    var side = dir === 'en-vi' ? 'vi' : 'en';
    var opts = shuffle([word].concat(distractors(word, side)));
    round.q = { word: word, dir: dir, opts: opts, answered: false };
    renderQuestion();
  }

  function renderEmpty() {
    $('dirLabel').textContent = 'You need at least 3 words to start.';
    $('promptWord').textContent = 'Import some words';
    $('promptIpa').hidden = true; $('speakPrompt').hidden = true;
    $('promptCtx').textContent = '';
    $('options').innerHTML = '';
    $('feedback').hidden = true;
  }

  function renderStaff() {
    var html = '';
    for (var i = 0; i < round.len; i++) {
      var r = round.results[i];
      var cls = r ? (r.ok ? 'ok' : 'bad') : (i === round.i ? 'now' : '');
      html += '<i class="' + cls + '"></i>';
    }
    $('staff').innerHTML = html;
    var ok = round.results.filter(function (r) { return r.ok; }).length;
    $('qNum').textContent = 'Question ' + Math.min(round.i + 1, round.len) + ' of ' + round.len;
    $('score').textContent = ok + ' correct' + (round.results.length - ok ? ', ' + (round.results.length - ok) + ' missed' : '');
  }

  function renderQuestion() {
    var q = round.q, w = q.word;
    var enToVi = q.dir === 'en-vi';
    $('dirLabel').textContent = enToVi ? 'What does this mean in Vietnamese?' : 'Which English term means this?';
    $('promptWord').textContent = enToVi ? w.en : w.vi;
    $('promptWord').lang = enToVi ? 'en' : 'vi';
    $('promptIpa').textContent = enToVi ? (w.ipa || '') : '';
    $('promptIpa').hidden = !enToVi || !w.ipa;
    $('speakPrompt').hidden = !enToVi || !canSpeak;
    $('promptCtx').innerHTML = highlight(enToVi ? w.exEn : w.exVi, enToVi ? w.en : w.vi);
    $('promptCtx').lang = enToVi ? 'en' : 'vi';

    $('options').innerHTML = q.opts.map(function (o, i) {
      var label = enToVi
        ? esc(o.vi)
        : esc(o.en) + (o.ipa ? '<small>' + esc(o.ipa) + '</small>' : '');
      return '<button type="button" class="opt" data-i="' + i + '" lang="' + (enToVi ? 'vi' : 'en') + '">' +
        '<span class="key">' + (i + 1) + '</span><span class="t">' + label + '</span></button>';
    }).join('');
    $('feedback').hidden = true;
    renderStaff();
  }

  function answer(i) {
    var q = round.q;
    if (!q || q.answered || !q.opts[i]) return;
    q.answered = true;
    var picked = q.opts[i];
    var ok = picked.key === q.word.key;
    var btns = $('options').querySelectorAll('.opt');
    btns.forEach(function (b, j) {
      b.disabled = true;
      if (q.opts[j].key === q.word.key) b.classList.add('right');
      else if (j === i) b.classList.add('wrong');
      else b.classList.add('dim');
    });

    var s = stats[q.word.key] || { r: 0, w: 0, lvl: 0 };
    if (ok) { s.r++; s.lvl = Math.min((s.lvl || 0) + 1, 5); } else { s.w++; s.lvl = 0; }
    s.t = Date.now();
    stats[q.word.key] = s;
    store.set(LS.stats, stats);

    round.results[round.i] = { ok: ok, key: q.word.key };
    round.asked.push(q.word.key);

    var w = q.word;
    $('verdict').textContent = ok ? 'Correct' : 'Not quite';
    $('verdict').className = 'verdict ' + (ok ? 'ok' : 'bad');
    $('fbEn').textContent = w.en;
    $('fbIpa').textContent = w.ipa || '';
    $('fbVi').textContent = w.vi;
    $('speakAnswer').hidden = !canSpeak;
    setEx('fbExEn', 'EN', w.exEn, w.en);
    setEx('fbExVi', 'VI', w.exVi, w.vi);
    $('btnNext').textContent = round.i + 1 >= round.len ? 'See results' : 'Next question';
    $('feedback').hidden = false;
    renderStaff();
    $('btnNext').focus({ preventScroll: true });
    var fb = $('feedback').getBoundingClientRect();
    if (fb.bottom > window.innerHeight) {
      $('feedback').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  function setEx(id, lang, sentence, term) {
    var el = $(id);
    el.hidden = !sentence;
    el.setAttribute('data-lang', lang);
    el.lang = lang.toLowerCase();
    el.innerHTML = sentence ? highlight(sentence, term) : '';
  }

  function goNext() {
    if (!round || !round.q || !round.q.answered) return;
    round.i++;
    if (round.i >= round.len) showSummary(); else nextQuestion();
  }

  function showSummary() {
    var ok = round.results.filter(function (r) { return r.ok; }).length;
    var missed = round.results.filter(function (r) { return !r.ok; })
      .map(function (r) { return byKey.get(r.key); }).filter(Boolean);
    // unique
    var seen = {}; missed = missed.filter(function (w) { return seen[w.key] ? false : (seen[w.key] = true); });
    $('quiz').hidden = true;
    $('summary').hidden = false;
    $('sumTitle').textContent = ok + ' / ' + round.len + ' correct';
    $('sumText').textContent = missed.length
      ? 'Words you missed this round. They will come up more often until you get them right.'
      : 'No mistakes this round.';
    $('sumList').innerHTML = missed.map(function (w) {
      return '<li><span><b>' + esc(w.en) + '</b> <span class="ipa">' + esc(w.ipa || '') + '</span></span><span class="vi">' + esc(w.vi) + '</span></li>';
    }).join('');
    $('btnRetry').hidden = !missed.length;
    $('btnRetry').textContent = 'Practise the ' + missed.length + ' missed word' + (missed.length === 1 ? '' : 's');
    $('btnRetry').onclick = function () { newRound(missed); };
    renderStaff();
    $('qNum').textContent = 'Round finished';
    $('btnNewRound').focus({ preventScroll: true });
  }

  // ---------- settings UI ----------
  function renderMode() {
    document.querySelectorAll('.seg button').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.mode === settings.mode));
    });
    $('roundLen').value = String(settings.len);
  }

  document.querySelectorAll('.seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      settings.mode = b.dataset.mode;
      store.set(LS.settings, settings);
      renderMode();
      if (round && round.q && !round.q.answered && !$('quiz').hidden) nextQuestion(round.q.word);
    });
  });
  $('roundLen').addEventListener('change', function () {
    settings.len = parseInt(this.value, 10) || 20;
    store.set(LS.settings, settings);
    newRound();
  });

  $('options').addEventListener('click', function (e) {
    var b = e.target.closest('.opt');
    if (b) answer(parseInt(b.dataset.i, 10));
  });
  $('btnNext').addEventListener('click', goNext);
  $('btnNewRound').addEventListener('click', function () { newRound(); });
  $('speakPrompt').addEventListener('click', function () { speak(round.q.word.en, 'en-US'); });
  $('speakAnswer').addEventListener('click', function () { speak(round.q.word.en, 'en-US'); });

  document.addEventListener('keydown', function (e) {
    if (document.querySelector('dialog[open]')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!round || $('quiz').hidden) return;
    if (['1', '2', '3'].indexOf(e.key) !== -1) { answer(parseInt(e.key, 10) - 1); e.preventDefault(); }
    else if (e.key === 'Enter' && round.q && round.q.answered && e.target.tagName !== 'BUTTON') { goNext(); e.preventDefault(); }
  });

  // ---------- toast ----------
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  // ---------- import: parsing ----------
  function parseDelimited(text) {
    text = text.replace(/^﻿/, '');
    var first = (text.split(/\r?\n/).filter(function (l) { return l.trim(); })[0]) || '';
    var d = ',';
    if (first.indexOf('\t') !== -1) d = '\t';
    else if ((first.match(/;/g) || []).length > (first.match(/,/g) || []).length) d = ';';
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"' && f === '') q = true;
      else if (c === d) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); rows.push(row); row = []; f = '';
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); });
  }

  function fieldOfHeader(h) {
    var s = String(h || '').trim().toLowerCase();
    if (!s) return null;
    if (/^(exen|example_?en|sentence_?en)$/.test(s)) return 'exEn';
    if (/^(exvi|example_?vi|sentence_?vi)$/.test(s)) return 'exVi';
    if (/(example|sentence|context|ví dụ|vi du|câu|cau)/.test(s)) {
      if (/(việt|viet|\bvi\b|\bvn\b)/.test(s)) return 'exVi';
      return 'exEn';
    }
    if (/(ipa|pronun|phiên âm|phien am|phát âm)/.test(s)) return 'ipa';
    if (/(vietnam|việt|viet|^vi$|^vn$|nghĩa|nghia|meaning|definition|translation)/.test(s)) return 'vi';
    if (/(english|anh|^en$|term|word|thuật ngữ|^từ)/.test(s)) return 'en';
    return null;
  }

  // IPA symbols that never appear in Vietnamese spelling
  function looksLikeIpa(s) { return /^\s*[\/\[]/.test(s) || /[əɪʊʃʒθðŋæɑɔɛˈˌː]/.test(s); }

  function rowsToWords(rows) {
    if (!rows.length) return { words: [], skipped: 0 };
    var map = null;
    var headerMap = rows[0].map(fieldOfHeader);
    if (headerMap.indexOf('en') !== -1 && headerMap.indexOf('vi') !== -1) {
      map = headerMap; rows = rows.slice(1);
      // Columns to the right of the header (e.g. examples with no heading) fall back to the standard order.
      var std = ['en', 'ipa', 'vi', 'exEn', 'exVi'];
      var widest = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat([map.length]));
      for (var c = 0; c < widest; c++) {
        if (!map[c] && map.indexOf(std[c]) === -1) map[c] = std[c] || null;
      }
    }
    if (!map) {
      var ncol = Math.max.apply(null, rows.map(function (r) { return r.length; }));
      if (ncol === 2) map = ['en', 'vi'];
      else {
        map = ['en', 'ipa', 'vi', 'exEn', 'exVi'];
        // English | Vietnamese | ... (no IPA column): detect by checking column 2
        var ipaHits = rows.filter(function (r) { return r[1] && looksLikeIpa(r[1]); }).length;
        var viHits = rows.filter(function (r) { return r[2] && looksLikeIpa(r[2]); }).length;
        if (ipaHits === 0 && viHits > 0) map = ['en', 'vi', 'ipa', 'exEn', 'exVi'];
        else if (ipaHits === 0 && ncol === 4) map = ['en', 'vi', 'exEn', 'exVi'];
      }
    }
    var out = [], skipped = 0;
    rows.forEach(function (r) {
      var w = {};
      map.forEach(function (f, i) { if (f && r[i] != null && !w[f]) w[f] = String(r[i]).replace(/\s+/g, ' ').trim(); });
      if (!w.en || !w.vi) { skipped++; return; }
      if (w.ipa && !/^[\/\[]/.test(w.ipa)) w.ipa = '/' + w.ipa + '/';
      out.push(clean(w));
    });
    return { words: out, skipped: skipped };
  }

  function parseJson(text) {
    var data = JSON.parse(text);
    if (data && !Array.isArray(data) && Array.isArray(data.words)) data = data.words;
    if (!Array.isArray(data)) throw new Error('The JSON must be a list of words.');
    if (data.length && Array.isArray(data[0])) return rowsToWords(data);
    var keys = {};
    data.forEach(function (o) { Object.keys(o || {}).forEach(function (k) { keys[k] = 1; }); });
    var cols = Object.keys(keys);
    var rows = [cols].concat(data.map(function (o) { return cols.map(function (k) { return o[k]; }); }));
    // headers like en/ipa/vi/exEn/exVi are understood by fieldOfHeader
    return rowsToWords(rows);
  }

  // Minimal .zip reader for .docx (uses the browser's built-in DecompressionStream).
  function unzipEntry(buf, name) {
    var dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
    var eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return Promise.reject(new Error('This file is not a valid .docx.'));
    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true);
      var nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var fname = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      if (fname === name) {
        var start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
        var data = u8.slice(start, start + csize);
        if (method === 0) return Promise.resolve(dec.decode(data));
        if (method !== 8) return Promise.reject(new Error('Unsupported compression in this .docx.'));
        if (typeof DecompressionStream === 'undefined') {
          return Promise.reject(new Error('This browser cannot open .docx files. Copy the table in Word and paste it below instead.'));
        }
        var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(stream).arrayBuffer().then(function (b) { return dec.decode(b); });
      }
      p += 46 + nlen + xlen + clen;
    }
    return Promise.reject(new Error('No document text found in this .docx.'));
  }

  function docxRows(xml) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    var rows = [];
    Array.prototype.forEach.call(doc.getElementsByTagNameNS(W, 'tr'), function (tr) {
      var cells = [];
      Array.prototype.forEach.call(tr.childNodes, function (tc) {
        if (tc.localName !== 'tc') return;
        var paras = [];
        Array.prototype.forEach.call(tc.getElementsByTagNameNS(W, 'p'), function (p) {
          var t = '';
          Array.prototype.forEach.call(p.getElementsByTagNameNS(W, 't'), function (x) { t += x.textContent; });
          if (t.trim()) paras.push(t.trim());
        });
        cells.push(paras.join(' '));
      });
      if (cells.some(function (c) { return c; })) rows.push(cells);
    });
    if (!rows.length) throw new Error('No table found in this Word file. Put the words in a table: English | IPA | Vietnamese | examples.');
    return rows;
  }

  function parseFile(file) {
    var name = file.name.toLowerCase();
    if (name.endsWith('.docx')) {
      return file.arrayBuffer().then(function (buf) { return unzipEntry(buf, 'word/document.xml'); })
        .then(function (xml) { return rowsToWords(docxRows(xml)); });
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      return Promise.reject(new Error('Save the Excel sheet as CSV (UTF-8), or copy the cells and paste them below.'));
    }
    return file.text().then(function (text) {
      if (name.endsWith('.json') || /^\s*[\[{]/.test(text)) return parseJson(text);
      return rowsToWords(parseDelimited(text));
    });
  }

  // ---------- import: UI ----------
  var staged = [];

  function showPreview(result, errMsg) {
    var el = $('importPreview');
    el.hidden = false;
    if (errMsg) {
      el.innerHTML = '<p class="err">' + esc(errMsg) + '</p>';
      staged = []; $('btnDoImport').disabled = true; $('btnDoImport').textContent = 'Add words';
      return;
    }
    var found = result.words;
    var kind = function (w) {
      var ex = byKey.get(keyOf(w.en));
      if (!ex) return 'new';
      return FIELDS.every(function (f) { return !w[f] || w[f] === ex[f]; }) ? 'same' : 'upd';
    };
    var nNew = 0, nUpd = 0, nSame = 0;
    staged = found.filter(function (w) {
      var k = kind(w);
      if (k === 'new') nNew++; else if (k === 'upd') nUpd++; else nSame++;
      return k !== 'same';
    });
    var noEx = found.filter(function (w) { return !byKey.has(keyOf(w.en)) && !w.exEn && !w.exVi; }).length;
    var html;
    if (found.length) {
      html = '<b>Found ' + found.length + ' word' + (found.length === 1 ? '' : 's') + '</b>: ' +
        nNew + ' new, ' + nUpd + ' with changes' + (nSame ? ', ' + nSame + ' already in your list' : '') + '.';
      if (result.skipped) html += ' ' + result.skipped + ' row' + (result.skipped === 1 ? ' was' : 's were') + ' skipped (no English or Vietnamese).';
      if (noEx) html += ' ' + noEx + ' new word' + (noEx === 1 ? ' has' : 's have') + ' no example sentence.';
      var sample = staged.length ? staged : found;
      html += '<ul>' + sample.slice(0, 5).map(function (w) {
        return '<li><b>' + esc(w.en) + '</b> ' + esc(w.ipa || '') + ' = ' + esc(w.vi) + '</li>';
      }).join('') + (sample.length > 5 ? '<li>…</li>' : '') + '</ul>';
    } else {
      html = '<p class="err">No words found. Check that each row has English in column 1 and Vietnamese in column 3, or add a header row.</p>';
    }
    el.innerHTML = html;
    $('btnDoImport').disabled = !staged.length;
    $('btnDoImport').textContent = staged.length ? 'Add ' + staged.length + ' word' + (staged.length === 1 ? '' : 's')
      : (found.length ? 'Nothing new to add' : 'Add words');
  }

  $('fileInput').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    $('pasteBox').value = '';
    parseFile(f).then(function (r) { showPreview(r); }, function (e) { showPreview(null, e.message || String(e)); });
  });

  var pasteTimer;
  $('pasteBox').addEventListener('input', function () {
    clearTimeout(pasteTimer);
    var v = this.value;
    pasteTimer = setTimeout(function () {
      if (!v.trim()) { $('importPreview').hidden = true; staged = []; $('btnDoImport').disabled = true; return; }
      $('fileInput').value = '';
      try {
        showPreview(/^\s*[\[{]/.test(v) ? parseJson(v) : rowsToWords(parseDelimited(v)));
      } catch (e) { showPreview(null, e.message || String(e)); }
    }, 250);
  });

  $('btnDoImport').addEventListener('click', function () {
    if (!staged.length) return;
    var cmap = new Map(custom.map(function (w) { return [keyOf(w.en), w]; }));
    staged.forEach(function (w) {
      var k = keyOf(w.en);
      cmap.set(k, Object.assign({}, cmap.get(k) || {}, w));
    });
    var next = Array.from(cmap.values());
    if (!store.set(LS.custom, next)) { toast('Could not save: this browser blocks storage.'); return; }
    custom = next;
    var n = staged.length;
    buildWords();
    staged = [];
    $('pasteBox').value = ''; $('fileInput').value = '';
    $('importPreview').hidden = true; $('btnDoImport').disabled = true; $('btnDoImport').textContent = 'Add words';
    $('dlgImport').close();
    toast('Added ' + n + ' word' + (n === 1 ? '' : 's') + '. They are now in the quiz.');
  });

  $('btnTemplate').addEventListener('click', function () {
    download('words-template.csv', toCsv([
      { en: 'Penstock', ipa: '/ˈpɛnstɒk/', vi: 'Đường ống áp lực', exEn: 'The {penstock} carries water to the turbines.', exVi: '{Đường ống áp lực} dẫn nước đến tua bin.' },
      { en: 'Spillway', ipa: '/ˈspɪlweɪ/', vi: 'Đập tràn', exEn: 'The {spillway} releases flood water safely.', exVi: '{Đập tràn} xả nước lũ an toàn.' }
    ]), 'text/csv');
  });

  // ---------- word list ----------
  function renderList() {
    var q = $('search').value.trim().toLowerCase();
    var f = $('filter').value;
    var list = words.filter(function (w) {
      if (f === 'custom' && w.src !== 'imported') return false;
      if (f === 'missed' && !(stats[w.key] && stats[w.key].w)) return false;
      if (!q) return true;
      return w.en.toLowerCase().indexOf(q) !== -1 || w.vi.toLowerCase().indexOf(q) !== -1;
    });
    var shown = list.slice(0, 300);
    $('listCount').textContent = list.length + ' word' + (list.length === 1 ? '' : 's') +
      (list.length > shown.length ? ' (showing the first 300, search to narrow down)' : '') +
      '. Progress and imported words are saved in this browser.';
    $('wlist').innerHTML = shown.map(function (w) {
      var s = stats[w.key];
      var st = s ? '<span class="stat" title="right / missed">✓' + s.r + ' ✗' + s.w + '</span>' : '';
      var del = w.src === 'imported' ? '<button class="del" data-k="' + esc(w.key) + '" type="button">Remove</button>' : '';
      return '<li><div class="en"><b>' + esc(w.en) + '</b>' + (w.src === 'imported' ? '<span class="tag">imported</span>' : '') +
        '<span class="ipa">' + esc(w.ipa || '') + '</span></div><div class="vi">' + esc(w.vi) + '</div><div class="act">' + st + del + '</div></li>';
    }).join('');
  }

  $('search').addEventListener('input', renderList);
  $('filter').addEventListener('change', renderList);
  $('wlist').addEventListener('click', function (e) {
    var b = e.target.closest('.del');
    if (!b) return;
    var k = b.dataset.k;
    custom = custom.filter(function (w) { return keyOf(w.en) !== k; });
    store.set(LS.custom, custom);
    buildWords(); renderList();
    toast('Removed.');
  });

  // Destructive buttons ask for a second click instead of a pop-up.
  function confirmClick(btn, question, action) {
    if (btn.dataset.armed) {
      clearTimeout(btn._t); delete btn.dataset.armed; btn.textContent = btn.dataset.label; action(); return;
    }
    btn.dataset.label = btn.textContent; btn.dataset.armed = '1'; btn.textContent = question;
    btn._t = setTimeout(function () { delete btn.dataset.armed; btn.textContent = btn.dataset.label; }, 4000);
  }
  $('btnClearCustom').addEventListener('click', function () {
    if (!custom.length) { toast('There are no imported words.'); return; }
    confirmClick(this, 'Click again to remove ' + custom.length, function () {
      custom = []; store.set(LS.custom, custom); buildWords(); renderList();
      toast('Imported words removed. Built-in words stay.');
    });
  });
  $('btnResetStats').addEventListener('click', function () {
    confirmClick(this, 'Click again to reset', function () {
      stats = {}; store.set(LS.stats, stats); renderList();
      toast('Progress reset.');
    });
  });

  function exportRows() { return words.map(function (w) { return clean(w); }); }
  function toCsv(list) {
    var q = function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; };
    return '﻿' + ['English', 'IPA', 'Vietnamese', 'English example', 'Vietnamese example'].map(q).join(',') + '\r\n' +
      list.map(function (w) { return FIELDS.map(function (f) { return q(w[f]); }).join(','); }).join('\r\n') + '\r\n';
  }
  function download(name, content, type) {
    var blob = new Blob([content], { type: type + ';charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  $('btnExportCsv').addEventListener('click', function () {
    download('technical-words.csv', toCsv(exportRows()), 'text/csv');
  });
  $('btnExportJs').addEventListener('click', function () {
    var body = exportRows().map(function (w) { return '  ' + JSON.stringify(w); }).join(',\n');
    download('words.js',
      '// Built-in word list. Fields: en, ipa, vi, exEn (English example), exVi (Vietnamese example).\n' +
      '// Wrap the word in {curly braces} inside an example to highlight it.\n' +
      'window.BUILTIN_WORDS = [\n' + body + '\n];\n', 'text/javascript');
    toast('Upload this words.js to your GitHub repo to make the words permanent.');
  });

  // ---------- dialogs ----------
  $('btnImport').addEventListener('click', function () { $('dlgImport').showModal(); });
  $('btnWords').addEventListener('click', function () { renderList(); $('dlgWords').showModal(); $('search').focus(); });
  document.querySelectorAll('dialog').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
  });

  // ---------- start ----------
  buildWords();
  renderMode();
  if (canSpeak) { try { speechSynthesis.getVoices(); } catch (e) { /* ignore */ } }
  newRound();
})();
