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
  ];

  const $ = (id) => document.getElementById(id);
  const cipherTypeEl = $("cipher-type");
  const vigKeyWrap = $("vig-key-wrap");
  const vigKeyEl = $("vig-key");
  const difficultyEl = $("difficulty");
  const puzzleEl = $("puzzle");
  const newBtn = $("new-game");
  const revealBtn = $("reveal");
  const clearBtn = $("clear");
  const shiftLeftBtn = $("shift-left");
  const shiftRightBtn = $("shift-right");
  const cipherEl = $("ciphertext");
  const decodedEl = $("decoded");
  const chartEl = $("freq-chart");
  const statusEl = $("status");

  // State
  // Caesar mode: state.shift is the player's guessed rotation. Slot i shows cipher letter (i + shift) mod 26.
  // Vigenère mode: state.slotOrder[i] is the cipher letter currently placed in plaintext slot ALPHABET[i] (individual swaps).
  let state = {
    cipherType: "caesar",
    plaintext: "",
    ciphertext: "",
    cipherFreq: {},
    trueShift: 0,
    subKey: "LEMON",
    cipherAlphabet: ALPHABET.slice(), // true mapping: plain[i] -> cipherAlphabet[i]
    truthCipherToPlain: {},           // inverse of cipherAlphabet
    shift: 0,
    slotOrder: ALPHABET.slice(),
  };

  const caesarEncrypt = (text, shift) =>
    text.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26 + 26) % 26 + base);
    });

  // Build a monoalphabetic substitution alphabet from a keyword.
  // Unique letters of the keyword come first, then the remaining letters A–Z in order.
  // Example: keyword "LEMON" -> cipher alphabet "LEMONABCDFGHIJKPQRSTUVWXYZ"
  // plaintext letter at index i maps to cipherAlphabet[i].
  const buildKeywordAlphabet = (key) => {
    const k = (key || "").toUpperCase().replace(/[^A-Z]/g, "");
    const seen = new Set();
    const out = [];
    for (const c of k) { if (!seen.has(c)) { seen.add(c); out.push(c); } }
    for (const c of ALPHABET) { if (!seen.has(c)) { seen.add(c); out.push(c); } }
    return out; // length 26
  };

  const substitutionEncrypt = (text, cipherAlphabet) =>
    text.replace(/[a-zA-Z]/g, (c) => {
      const upper = c.toUpperCase();
      const idx = upper.charCodeAt(0) - 65;
      const mapped = cipherAlphabet[idx];
      return c === upper ? mapped : mapped.toLowerCase();
    });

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

  // Slot cipher letter depending on mode.
  const slotCipherLetter = (i) => {
    if (state.cipherType === "caesar") {
      return ALPHABET[(i + state.shift) % 26];
    }
    return state.slotOrder[i];
  };

  const renderCiphertext = () => { cipherEl.textContent = state.ciphertext; };

  const renderDecoded = () => {
    if (state.cipherType === "caesar") {
      decodedEl.textContent = caesarEncrypt(state.ciphertext, -state.shift);
    } else {
      // Vigenère mode: apply the player's per-letter substitution guess.
      const guesses = {};
      state.slotOrder.forEach((cipherL, i) => { if (cipherL) guesses[cipherL] = ALPHABET[i]; });
      const out = state.ciphertext.replace(/[a-zA-Z]/g, (c) => {
        const upper = c.toUpperCase();
        const g = guesses[upper];
        if (!g) return "·";
        return c === upper ? g : g.toLowerCase();
      });
      decodedEl.textContent = out;
    }
  };

  const renderChart = () => {
    const cipherPct = state.cipherFreq;
    const maxPct = Math.max(
      ...ALPHABET.map((l) => Math.max(cipherPct[l], ENGLISH_FREQ[l])), 1
    );
    chartEl.innerHTML = "";
    ALPHABET.forEach((plaintextL, i) => {
      const cipherL = slotCipherLetter(i);
      const barPct = cipherL ? cipherPct[cipherL] : 0;
      const dotPct = ENGLISH_FREQ[plaintextL];
      const barHeight = (barPct / maxPct) * 100;
      const dotHeight = (dotPct / maxPct) * 100;
      const barDraggable = state.cipherType === "substitution" ? "draggable=\"true\"" : "";
      const isCorrect = state.cipherType === "substitution"
        && cipherL
        && state.truthCipherToPlain[cipherL] === plaintextL;
      const correctCls = isCorrect ? " correct" : "";

      const slot = document.createElement("div");
      slot.className = "freq-slot";
      slot.dataset.slot = plaintextL;
      slot.innerHTML = `
        <div class="freq-bar-wrap">
          <div class="freq-dot" style="bottom:${dotHeight}%" title="English ${plaintextL}: ${dotPct.toFixed(2)}%"></div>
          ${cipherL ? `
            <div class="freq-bar ${state.cipherType}${correctCls}" ${barDraggable} data-cipher="${cipherL}" style="height:${barHeight}%" title="Cipher ${cipherL}: ${barPct.toFixed(2)}%">
              <span class="bar-label">${cipherL}</span>
            </div>
          ` : ""}
        </div>
        <div class="freq-label">${plaintextL}</div>
      `;
      chartEl.appendChild(slot);
    });

    if (state.cipherType === "caesar") {
      chartEl.classList.add("mode-caesar");
      chartEl.classList.remove("mode-substitution");
      attachGroupDrag();
    } else {
      chartEl.classList.add("mode-substitution");
      chartEl.classList.remove("mode-caesar");
      attachIndividualDnD();
    }
  };

  // ---------- Caesar: group drag (attached once, gated by mode) ----------
  let groupDragInstalled = false;
  const caesarDrag = { dragging: false, startX: 0, startShift: 0, slotWidth: 1 };
  const installGroupDrag = () => {
    if (groupDragInstalled) return;
    groupDragInstalled = true;

    chartEl.addEventListener("pointerdown", (e) => {
      if (state.cipherType !== "caesar") return; // Vigenère uses HTML5 DnD on bars
      if (!e.target.closest(".freq-chart")) return;
      caesarDrag.dragging = true;
      caesarDrag.startX = e.clientX;
      caesarDrag.startShift = state.shift;
      const first = chartEl.querySelector(".freq-slot");
      caesarDrag.slotWidth = first ? first.getBoundingClientRect().width : 1;
      chartEl.classList.add("grabbing");
      e.preventDefault();
    });

    window.addEventListener("pointermove", (e) => {
      if (!caesarDrag.dragging) return;
      const dx = e.clientX - caesarDrag.startX;
      const delta = Math.round(dx / caesarDrag.slotWidth);
      const newShift = ((caesarDrag.startShift - delta) % 26 + 26) % 26;
      if (newShift !== state.shift) {
        state.shift = newShift;
        renderChart();
        renderDecoded();
        updateStatus();
      }
    });

    window.addEventListener("pointerup", () => {
      if (caesarDrag.dragging) {
        caesarDrag.dragging = false;
        chartEl.classList.remove("grabbing");
      }
    });
  };
  const attachGroupDrag = () => { installGroupDrag(); };

  // ---------- Vigenère: individual drag-and-drop swap ----------
  const attachIndividualDnD = () => {
    chartEl.querySelectorAll(".freq-bar").forEach((bar) => {
      bar.addEventListener("dragstart", (e) => {
        const slot = bar.closest(".freq-slot");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", slot.dataset.slot);
        bar.classList.add("dragging");
      });
      bar.addEventListener("dragend", () => {
        bar.classList.remove("dragging");
        chartEl.querySelectorAll(".freq-slot").forEach((s) => s.classList.remove("drop-target"));
      });
    });

    chartEl.querySelectorAll(".freq-slot").forEach((slot) => {
      slot.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        slot.classList.add("drop-target");
      });
      slot.addEventListener("dragleave", () => slot.classList.remove("drop-target"));
      slot.addEventListener("drop", (e) => {
        e.preventDefault();
        slot.classList.remove("drop-target");
        const srcSlot = e.dataTransfer.getData("text/plain");
        const dstSlot = slot.dataset.slot;
        if (!srcSlot || srcSlot === dstSlot) return;
        const srcIdx = ALPHABET.indexOf(srcSlot);
        const dstIdx = ALPHABET.indexOf(dstSlot);
        [state.slotOrder[srcIdx], state.slotOrder[dstIdx]] =
          [state.slotOrder[dstIdx], state.slotOrder[srcIdx]];
        renderChart();
        renderDecoded();
        updateStatus();
      });
    });
  };

  const updateStatus = () => {
    const plainUpper = state.plaintext.toUpperCase();
    const totalLetters = [...plainUpper].filter((c) => /[A-Z]/.test(c)).length;

    let decoded;
    if (state.cipherType === "caesar") {
      decoded = caesarEncrypt(state.ciphertext, -state.shift).toUpperCase();
    } else {
      const guesses = {};
      state.slotOrder.forEach((cipherL, i) => { if (cipherL) guesses[cipherL] = ALPHABET[i]; });
      decoded = state.ciphertext.toUpperCase().replace(/[A-Z]/g, (c) => guesses[c] || "·");
    }

    let correct = 0;
    for (let i = 0; i < plainUpper.length; i++) {
      if (/[A-Z]/.test(plainUpper[i]) && decoded[i] === plainUpper[i]) correct++;
    }
    const pct = totalLetters ? ((correct / totalLetters) * 100).toFixed(0) : 0;

    if (state.cipherType === "caesar") {
      if (totalLetters && correct === totalLetters) {
        statusEl.textContent = `Solved! All ${totalLetters} letters correct (shift = ${state.shift}).`;
        statusEl.style.color = "var(--accent)";
      } else {
        statusEl.textContent = `${correct} / ${totalLetters} letters correct (${pct}%). Current guess shift = ${state.shift}.`;
        statusEl.style.color = "";
      }
    } else {
      if (totalLetters && correct === totalLetters) {
        statusEl.textContent = `Solved! All ${totalLetters} letters correct.`;
        statusEl.style.color = "var(--accent)";
      } else {
        statusEl.textContent = `${correct} / ${totalLetters} letters correct (${pct}%).`;
        statusEl.style.color = "";
      }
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
      state.subKey = (vigKeyEl.value || "LEMON").toUpperCase().replace(/[^A-Z]/g, "") || "LEMON";
      state.cipherAlphabet = buildKeywordAlphabet(state.subKey);
      state.truthCipherToPlain = {};
      state.cipherAlphabet.forEach((c, i) => { state.truthCipherToPlain[c] = ALPHABET[i]; });
      state.ciphertext = substitutionEncrypt(state.plaintext, state.cipherAlphabet);
    }

    state.cipherFreq = computeFreq(state.ciphertext);
    state.shift = 0;
    state.slotOrder = ALPHABET.slice();

    renderCiphertext();
    renderChart();
    renderDecoded();
    updateStatus();
  };

  const reveal = () => {
    if (state.cipherType === "caesar") {
      state.shift = state.trueShift;
      renderChart();
      renderDecoded();
      updateStatus();
    } else {
      // Place each cipher letter into its true plaintext slot.
      state.slotOrder = ALPHABET.map((plaintextL, i) => state.cipherAlphabet[i]);
      renderChart();
      renderDecoded();
      updateStatus();
    }
  };

  const clearGuesses = () => {
    state.shift = 0;
    state.slotOrder = ALPHABET.slice();
    renderChart();
    renderDecoded();
    updateStatus();
  };

  // Shift buttons: work in both modes.
  // Caesar: rotate state.shift. Vigenère: rotate slotOrder as a group.
  const bumpShift = (delta) => {
    if (state.cipherType === "caesar") {
      state.shift = ((state.shift + delta) % 26 + 26) % 26;
    } else {
      // Rotate slotOrder array by delta positions.
      const n = state.slotOrder.length;
      const k = ((-delta) % n + n) % n;
      state.slotOrder = state.slotOrder.slice(k).concat(state.slotOrder.slice(0, k));
    }
    renderChart();
    renderDecoded();
    updateStatus();
  };

  const updateCipherTypeUI = () => {
    vigKeyWrap.classList.toggle("hidden", cipherTypeEl.value !== "substitution");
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
  shiftLeftBtn.addEventListener("click", () => bumpShift(-1));
  shiftRightBtn.addEventListener("click", () => bumpShift(1));
  difficultyEl.addEventListener("change", newGame);
  puzzleEl.addEventListener("change", newGame);
  cipherTypeEl.addEventListener("change", () => { updateCipherTypeUI(); newGame(); });
  vigKeyEl.addEventListener("change", newGame);

  updateCipherTypeUI();
  newGame();
})();
