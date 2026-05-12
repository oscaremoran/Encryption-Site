(() => {
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  const ENGLISH_FREQ = {
    A: 8.17, B: 1.49, C: 2.78, D: 4.25, E: 12.70, F: 2.23, G: 2.02, H: 6.09,
    I: 6.97, J: 0.15, K: 0.77, L: 4.03, M: 2.41, N: 6.75, O: 7.51, P: 1.93,
    Q: 0.10, R: 5.99, S: 6.33, T: 9.06, U: 2.76, V: 0.98, W: 2.36, X: 0.15,
    Y: 1.97, Z: 0.07,
  };

  const PUZZLES = [
    {
      title: "Puzzle 1",
      text: "The quick brown fox jumps over the lazy dog. Frequency analysis reveals what simple ciphers cannot hide.",
    },
    {
      title: "Puzzle 2",
      text: "In cryptography, a cipher is an algorithm for performing encryption or decryption. Without the key, the message should look like noise.",
    },
    {
      title: "Puzzle 3",
      text: "Attack at dawn. Send reinforcements to the eastern ridge before the enemy crosses the river at first light.",
    },
        {
      title: "Puzzle 4",
      text: "Decoding ciphers is pretty fun, once you get the hang of it. It can be difficult, but keep trying! It's a fun skill to have.",
    },
  ];

  const VIGENERE_KEYS = ["LEMON", "CIPHER", "SECRET", "SHADOW", "GARDEN", "WINTER"];

  const $ = (id) => document.getElementById(id);
  const cipherTypeEl = $("cipher-type");
  const difficultyEl = $("difficulty");
  const puzzleEl = $("puzzle");
  const newBtn = $("new-game");
  const revealBtn = $("reveal");
  const clearBtn = $("clear");
  const cipherEl = $("ciphertext");
  const decodedEl = $("decoded");
  const guessGridEl = $("guess-grid");
  const freqHintEl = $("freq-hint");
  const caesarPane = $("caesar-pane");
  const vigenerePane = $("vigenere-pane");
  const keywordInput = $("keyword-guess");
  const keywordHint = $("keyword-hint");
  const keywordGridEl = $("keyword-grid");
  const freqHintVigEl = $("freq-hint-vig");
  const vigSquareEl = $("vig-square");
  const statusEl = $("status");

  const applyCaesarCascade = (cipherL, plainL) => {
    const shift = mod(cipherL.charCodeAt(0) - plainL.charCodeAt(0), 26);
    state.guesses = {};
    ALPHABET.forEach((cL) => {
      state.guesses[cL] = ALPHABET[mod(cL.charCodeAt(0) - 65 - shift, 26)];
    });
  };

  let state = {
    cipherType: "caesar",
    plaintext: "",
    ciphertext: "",
    trueShift: 0,
    trueKeyword: "LEMON",
    guesses: {}, // cipher letter -> guessed plaintext letter
    keywordBoxes: [], // array of length = trueKeyword.length, each "" or a letter
    hintIndex: -1,    // index of the pre-filled hint box
    tryIndex: [],     // per-box index into the candidate-suggestion list (cycles on click)
  };

  const mod = (a, n) => ((a % n) + n) % n;

  const caesarEncrypt = (text, shift) =>
    text.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(mod(c.charCodeAt(0) - base + shift, 26) + base);
    });

  const vigenereEncrypt = (text, keyword) => {
    const key = keyword.toUpperCase().replace(/[^A-Z]/g, "");
    if (!key) return text;
    let ki = 0;
    return text.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      const shift = key.charCodeAt(ki % key.length) - 65;
      ki++;
      return String.fromCharCode(mod(c.charCodeAt(0) - base + shift, 26) + base);
    });
  };

  // Decrypt using a per-position key array; blank slots produce "·".
  const vigenereDecryptPartial = (text, keyBoxes) => {
    if (!keyBoxes.length) return text.replace(/[a-zA-Z]/g, "·");
    let ki = 0;
    return text.replace(/[a-zA-Z]/g, (c) => {
      const keyChar = keyBoxes[ki % keyBoxes.length];
      ki++;
      if (!keyChar) return "·";
      const base = c <= "Z" ? 65 : 97;
      const shift = keyChar.charCodeAt(0) - 65;
      return String.fromCharCode(mod(c.charCodeAt(0) - base - shift, 26) + base);
    });
  };

  const formatForDifficulty = (text) => {
    if (difficultyEl.value === "hard") {
      return text.toUpperCase().replace(/[^A-Z ]/g, "").replace(/\s+/g, " ").trim();
    }
    return text;
  };

  const computeFreq = (text) => {
    const counts = Object.fromEntries(ALPHABET.map((l) => [l, 0]));
    let total = 0;
    for (const c of text.toUpperCase()) {
      if (counts[c] !== undefined) { counts[c]++; total++; }
    }
    const pct = {};
    ALPHABET.forEach((l) => { pct[l] = total ? (counts[l] / total) * 100 : 0; });
    return pct;
  };

  const posColor = (pos, keyLen) => {
    const hue = Math.round((pos * 360) / Math.max(keyLen, 1));
    return `hsl(${hue}, 70%, 70%)`;
  };

  const renderCiphertext = () => {
    if (state.cipherType !== "vigenere") {
      cipherEl.textContent = state.ciphertext;
      return;
    }
    const keyLen = state.keywordBoxes.length || 1;
    let ki = 0;
    let html = "";
    for (const c of state.ciphertext) {
      if (/[a-zA-Z]/.test(c)) {
        const pos = ki % keyLen;
        const color = posColor(pos, keyLen);
        html += `<span class="cipher-letter" style="color:${color}">${escapeHtml(c)}</span>`;
        ki++;
      } else if (c === "\n") {
        html += "<br/>";
      } else {
        html += escapeHtml(c);
      }
    }
    cipherEl.innerHTML = html;
  };

  // Per-position cipher-letter frequency for Vigenère.
  const computePerPositionFreq = () => {
    const keyLen = state.keywordBoxes.length || 1;
    const counts = Array.from({ length: keyLen }, () => Object.fromEntries(ALPHABET.map((l) => [l, 0])));
    const totals = Array(keyLen).fill(0);
    let ki = 0;
    for (const c of state.ciphertext.toUpperCase()) {
      if (/[A-Z]/.test(c)) {
        const pos = ki % keyLen;
        counts[pos][c]++;
        totals[pos]++;
        ki++;
      }
    }
    return { counts, totals };
  };

  const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const renderDecoded = () => {
    const keyLen = state.cipherType === "vigenere" ? (state.keywordBoxes.length || 1) : 1;
    let ki = 0;
    let html = "";
    let inWord = false;
    const openWord = () => { if (!inWord) { html += `<span class="dec-word">`; inWord = true; } };
    const closeWord = () => { if (inWord) { html += `</span>`; inWord = false; } };
    for (const c of state.ciphertext) {
      if (/\s/.test(c)) {
        closeWord();
        if (c === "\n") html += "<br/>";
        else html += `<span class="dec-space"> </span>`;
        continue;
      }
      openWord();
      if (/[a-zA-Z]/.test(c)) {
        const cipherUpper = c.toUpperCase();
        const isLower = c !== cipherUpper;
        let plain = "";
        let posLabel = "";
        let cellStyle = "";
        let posAttr = "";
        if (state.cipherType === "caesar") {
          plain = state.guesses[cipherUpper] || "";
          if (plain && isLower) plain = plain.toLowerCase();
        } else {
          const pos = ki % keyLen;
          posAttr = `data-pos="${pos}"`;
          const keyChar = state.keywordBoxes[pos];
          if (keyChar) {
            const shift = keyChar.charCodeAt(0) - 65;
            const base = isLower ? 97 : 65;
            plain = String.fromCharCode(mod(c.charCodeAt(0) - base - shift, 26) + base);
          }
          posLabel = `<span class="dec-pos">${pos + 1}</span>`;
          cellStyle = `style="color:${posColor(pos, keyLen)}"`;
        }
        html += `<span class="dec-cell" ${cellStyle}>${posLabel}<input class="dec-input" data-i="${ki}" data-cipher="${cipherUpper}" data-lower="${isLower ? 1 : 0}" ${posAttr} value="${plain}" maxlength="1" autocomplete="off" spellcheck="false" /></span>`;
        ki++;
      } else {
        html += `<span class="dec-cell"><span class="dec-pos"></span><span class="dec-static">${escapeHtml(c)}</span></span>`;
      }
    }
    closeWord();
    decodedEl.innerHTML = html;
    attachDecodedHandlers();
  };

  const attachDecodedHandlers = () => {
    decodedEl.querySelectorAll(".dec-input").forEach((inp) => {
      inp.addEventListener("focus", (e) => e.target.select());
      inp.addEventListener("keydown", (e) => {
        const i = parseInt(e.target.dataset.i, 10);
        if (e.key === "Backspace" && !e.target.value) {
          const prev = decodedEl.querySelector(`.dec-input[data-i="${i - 1}"]`);
          if (prev) { prev.focus(); e.preventDefault(); }
        } else if (e.key === "ArrowLeft") {
          const prev = decodedEl.querySelector(`.dec-input[data-i="${i - 1}"]`);
          if (prev) { prev.focus(); e.preventDefault(); }
        } else if (e.key === "ArrowRight") {
          const next = decodedEl.querySelector(`.dec-input[data-i="${i + 1}"]`);
          if (next) { next.focus(); e.preventDefault(); }
        }
      });
      inp.addEventListener("input", (e) => {
        const cipherL = e.target.dataset.cipher;
        const i = parseInt(e.target.dataset.i, 10);
        const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, "");
        if (state.cipherType === "caesar") {
          if (v) applyCaesarCascade(cipherL, v);
          else state.guesses = {};
          renderGuessGrid();
        } else {
          const pos = parseInt(e.target.dataset.pos, 10);
          if (pos === state.hintIndex) {
            // Don't let typing override the locked hint position.
            renderDecoded();
            return;
          }
          if (v) {
            const shift = mod(cipherL.charCodeAt(0) - v.charCodeAt(0), 26);
            state.keywordBoxes[pos] = ALPHABET[shift];
          } else {
            state.keywordBoxes[pos] = "";
          }
          syncKeywordInput();
          renderKeywordGrid();
          renderKeywordHint();
          renderVigSquare();
        }
        renderDecoded();
        // Auto-advance focus on a successful typed letter.
        const target = v
          ? decodedEl.querySelector(`.dec-input[data-i="${i + 1}"]`)
          : decodedEl.querySelector(`.dec-input[data-i="${i}"]`);
        if (target) target.focus();
        updateStatus();
      });
    });
  };

  const renderGuessGrid = () => {
    const cipherFreq = computeFreq(state.ciphertext);
    guessGridEl.innerHTML = "";
    ALPHABET.forEach((cipherL) => {
      const cell = document.createElement("div");
      cell.className = "guess-cell";
      const guess = state.guesses[cipherL] || "";
      const trueShift = state.trueShift;
      const truePlain = ALPHABET[mod(cipherL.charCodeAt(0) - 65 - trueShift, 26)];
      const isCorrect = guess && guess === truePlain;
      const isWrong = guess && guess !== truePlain;
      cell.innerHTML = `
        <div class="guess-cipher">${cipherL}</div>
        <div class="guess-freq">${cipherFreq[cipherL].toFixed(1)}%</div>
        <input class="guess-input ${isCorrect ? "correct" : ""} ${isWrong ? "wrong" : ""}"
               type="text" maxlength="1" data-cipher="${cipherL}" value="${guess}" />
      `;
      guessGridEl.appendChild(cell);
    });

    guessGridEl.querySelectorAll(".guess-input").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const cipherL = e.target.dataset.cipher;
        const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, "");
        if (v) {
          applyCaesarCascade(cipherL, v);
          // Auto-advance to next box
          const next = e.target.closest(".guess-cell").nextElementSibling;
          if (next) next.querySelector(".guess-input").focus();
        } else {
          state.guesses = {};
        }
        renderGuessGrid();
        renderDecoded();
        updateStatus();
      });
      inp.addEventListener("focus", (e) => e.target.select());
    });
  };

  const freqHintHTML = () => {
    const sorted = ALPHABET.slice().sort((a, b) => ENGLISH_FREQ[b] - ENGLISH_FREQ[a]);
    const max = ENGLISH_FREQ[sorted[0]];
    return sorted.map((l) => {
      const pct = ENGLISH_FREQ[l];
      const w = (pct / max) * 100;
      return `<div class="freq-row">
        <span class="freq-row-letter">${l}</span>
        <div class="freq-row-bar"><div style="width:${w}%"></div></div>
        <span class="freq-row-pct">${pct.toFixed(2)}%</span>
      </div>`;
    }).join("");
  };
  const renderFreqHint = () => { freqHintEl.innerHTML = freqHintHTML(); };
  const renderFreqHintVig = () => { freqHintVigEl.innerHTML = freqHintHTML(); };

  const renderVigSquare = () => {
    const activeKeys = new Set(state.keywordBoxes.filter((c) => c));
    const cells = [];
    // Header row: blank corner + A..Z column headers
    cells.push(`<div class="vsq-cell vsq-corner"></div>`);
    ALPHABET.forEach((l) => cells.push(`<div class="vsq-cell vsq-head">${l}</div>`));
    // Each row: key letter header + shifted alphabet
    ALPHABET.forEach((keyL, r) => {
      const isActive = activeKeys.has(keyL);
      const rowCls = isActive ? " vsq-row-active" : "";
      cells.push(`<div class="vsq-cell vsq-head vsq-keyhead${rowCls}">${keyL}</div>`);
      ALPHABET.forEach((_, c) => {
        const letter = ALPHABET[(c + r) % 26];
        cells.push(`<div class="vsq-cell${rowCls}">${letter}</div>`);
      });
    });
    vigSquareEl.innerHTML = cells.join("");
  };

  const syncKeywordInput = () => {
    // Show only non-hint positions in order; preserve gaps with spaces.
    const chars = [];
    state.keywordBoxes.forEach((c, i) => {
      if (i === state.hintIndex) return;
      chars.push(c || " ");
    });
    keywordInput.value = chars.join("").trimEnd();
  };

  const renderKeywordGrid = () => {
    keywordGridEl.innerHTML = "";
    const { counts, totals } = computePerPositionFreq();
    const keyLen = state.keywordBoxes.length || 1;
    state.keywordBoxes.forEach((letter, i) => {
      const isHint = i === state.hintIndex;
      const isCorrect = letter && letter === state.trueKeyword[i];
      const isWrong = letter && !isCorrect;

      // Build candidate key letters for this position by assuming each of the
      // most common cipher letters at this position is plaintext E.
      const sorted = ALPHABET.slice()
        .filter((l) => counts[i][l] > 0)
        .sort((a, b) => counts[i][b] - counts[i][a]);
      const candidates = sorted.slice(0, 5).map((cipherL) => {
        const keyL = ALPHABET[mod(cipherL.charCodeAt(0) - 65 - 4, 26)]; // E is index 4
        return { cipherL, keyL };
      });
      const tryIdx = (state.tryIndex[i] || 0) % Math.max(candidates.length, 1);
      const suggestion = candidates[tryIdx];
      const tryBtnHTML = !isHint && suggestion
        ? `<button class="kw-try" data-pos="${i}" title="Most common cipher letter at this position is ${suggestion.cipherL}; if that's plaintext E, the key letter is ${suggestion.keyL}. Click to fill, click again to cycle.">Try: ${suggestion.keyL}</button>`
        : "";
      const color = posColor(i, keyLen);

      const cell = document.createElement("div");
      cell.className = "keyword-cell";
      cell.innerHTML = `
        <div class="keyword-pos" style="color:${color}">${i + 1}</div>
        <input class="keyword-input ${isHint ? "hint" : ""} ${isCorrect && !isHint ? "correct" : ""} ${isWrong ? "wrong" : ""}"
               type="text" maxlength="1" data-pos="${i}" value="${letter}" ${isHint ? "readonly" : ""} />
        ${tryBtnHTML}
      `;
      keywordGridEl.appendChild(cell);
    });
    keywordGridEl.querySelectorAll(".keyword-input").forEach((inp) => {
      if (inp.readOnly) return;
      inp.addEventListener("input", (e) => {
        const pos = parseInt(e.target.dataset.pos, 10);
        const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, "");
        state.keywordBoxes[pos] = v;
        if (v) {
          // Auto-advance to the next editable box
          let next = e.target.closest(".keyword-cell").nextElementSibling;
          while (next && next.querySelector(".keyword-input").readOnly) {
            next = next.nextElementSibling;
          }
          if (next) next.querySelector(".keyword-input").focus();
        }
        syncKeywordInput();
        renderKeywordGrid();
        renderKeywordHint();
        renderVigSquare();
        renderDecoded();
        updateStatus();
      });
      inp.addEventListener("focus", (e) => e.target.select());
    });

    keywordGridEl.querySelectorAll(".kw-try").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const pos = parseInt(e.currentTarget.dataset.pos, 10);
        const sortedAtPos = ALPHABET.slice()
          .filter((l) => counts[pos][l] > 0)
          .sort((a, b) => counts[pos][b] - counts[pos][a]);
        const cands = sortedAtPos.slice(0, 5).map((cipherL) =>
          ALPHABET[mod(cipherL.charCodeAt(0) - 65 - 4, 26)]
        );
        if (!cands.length) return;
        const cur = state.tryIndex[pos] || 0;
        state.keywordBoxes[pos] = cands[cur];
        state.tryIndex[pos] = (cur + 1) % cands.length;
        syncKeywordInput();
        renderKeywordGrid();
        renderKeywordHint();
        renderVigSquare();
        renderDecoded();
        updateStatus();
      });
    });
  };

  const renderKeywordHint = () => {
    const filled = state.keywordBoxes.filter((c) => c).length;
    const total = state.trueKeyword.length;
    const guess = state.keywordBoxes.join("");
    if (filled === total && guess === state.trueKeyword) {
      keywordHint.textContent = `Correct! The keyword is "${state.trueKeyword}".`;
      keywordHint.style.color = "var(--accent)";
    } else {
      keywordHint.textContent = `Keyword length: ${total}. ${filled} of ${total} boxes filled.`;
      keywordHint.style.color = "";
    }
  };

  const updateStatus = () => {
    const plainUpper = state.plaintext.toUpperCase();
    const totalLetters = [...plainUpper].filter((c) => /[A-Z]/.test(c)).length;

    let decoded;
    if (state.cipherType === "caesar") {
      decoded = state.ciphertext.toUpperCase().replace(/[A-Z]/g, (c) => state.guesses[c] || "·");
    } else {
      decoded = vigenereDecryptPartial(state.ciphertext, state.keywordBoxes).toUpperCase();
    }

    let correct = 0;
    for (let i = 0; i < plainUpper.length; i++) {
      if (/[A-Z]/.test(plainUpper[i]) && decoded[i] === plainUpper[i]) correct++;
    }
    const pct = totalLetters ? ((correct / totalLetters) * 100).toFixed(0) : 0;

    if (totalLetters && correct === totalLetters) {
      statusEl.textContent = `Solved! All ${totalLetters} letters correct.`;
      statusEl.style.color = "var(--accent)";
    } else {
      statusEl.textContent = `${correct} / ${totalLetters} letters correct (${pct}%).`;
      statusEl.style.color = "";
    }
  };

  const newGame = () => {
    state.cipherType = cipherTypeEl.value;
    const p = PUZZLES[parseInt(puzzleEl.value, 10) || 0];
    state.plaintext = formatForDifficulty(p.text);

    if (state.cipherType === "caesar") {
      state.trueShift = 1 + Math.floor(Math.random() * 25);
      state.ciphertext = caesarEncrypt(state.plaintext, state.trueShift);
    } else {
      state.trueKeyword = VIGENERE_KEYS[Math.floor(Math.random() * VIGENERE_KEYS.length)];
      state.ciphertext = vigenereEncrypt(state.plaintext, state.trueKeyword);
      state.keywordBoxes = Array(state.trueKeyword.length).fill("");
      state.hintIndex = Math.floor(Math.random() * state.trueKeyword.length);
      state.keywordBoxes[state.hintIndex] = state.trueKeyword[state.hintIndex];
      state.tryIndex = Array(state.trueKeyword.length).fill(0);
    }

    state.guesses = {};
    syncKeywordInput();

    caesarPane.classList.toggle("hidden", state.cipherType !== "caesar");
    vigenerePane.classList.toggle("hidden", state.cipherType !== "vigenere");

    renderCiphertext();
    renderGuessGrid();
    renderFreqHint();
    renderKeywordGrid();
    renderKeywordHint();
    renderFreqHintVig();
    renderVigSquare();
    renderDecoded();
    updateStatus();
  };

  const reveal = () => {
    if (state.cipherType === "caesar") {
      state.guesses = {};
      ALPHABET.forEach((cipherL) => {
        state.guesses[cipherL] = ALPHABET[mod(cipherL.charCodeAt(0) - 65 - state.trueShift, 26)];
      });
      renderGuessGrid();
    } else {
      state.keywordBoxes = state.trueKeyword.split("");
      syncKeywordInput();
      renderKeywordGrid();
      renderKeywordHint();
      renderVigSquare();
    }
    renderDecoded();
    updateStatus();
  };

  const clearGuesses = () => {
    state.guesses = {};
    if (state.cipherType === "vigenere") {
      state.keywordBoxes = Array(state.trueKeyword.length).fill("");
      state.keywordBoxes[state.hintIndex] = state.trueKeyword[state.hintIndex];
      state.tryIndex = Array(state.trueKeyword.length).fill(0);
      syncKeywordInput();
      renderKeywordGrid();
      renderKeywordHint();
      renderVigSquare();
    }
    renderGuessGrid();
    renderDecoded();
    updateStatus();
  };

  PUZZLES.forEach((p, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = p.title;
    puzzleEl.appendChild(opt);
  });

  newBtn.addEventListener("click", newGame);
  revealBtn.addEventListener("click", reveal);
  clearBtn.addEventListener("click", clearGuesses);
  difficultyEl.addEventListener("change", newGame);
  puzzleEl.addEventListener("change", newGame);
  cipherTypeEl.addEventListener("change", newGame);
  keywordInput.addEventListener("input", (e) => {
    const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, "");
    let vi = 0;
    for (let i = 0; i < state.keywordBoxes.length; i++) {
      if (i === state.hintIndex) continue;
      state.keywordBoxes[i] = v[vi] || "";
      vi++;
    }
    renderKeywordGrid();
    renderKeywordHint();
    renderVigSquare();
    renderDecoded();
    updateStatus();
  });

  newGame();
})();
