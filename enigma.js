(() => {
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const idx = (c) => c.charCodeAt(0) - 65;
  const chr = (i) => String.fromCharCode(((i % 26) + 26) % 26 + 65);

  // Historical M3 rotor wirings and notches.
  const ROTORS = {
    I:   { wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notch: "Q" },
    II:  { wiring: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notch: "E" },
    III: { wiring: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notch: "V" },
    IV:  { wiring: "ESOVPZJAYQUIRHXLNFTGKDCMWB", notch: "J" },
    V:   { wiring: "VZBRGITYUPSDNHLXAWMJQOFECK", notch: "Z" },
  };

  const REFLECTORS = {
    B: "YRUHQSLDPXNGOKMIEBFZCWVJAT",
    C: "FVPJIAOYEDRZXWGCTKUQSBNMHL",
  };

  // Rotor state: which rotor type, ring setting (offset), position (offset)
  // Slots: 0 = left, 1 = middle, 2 = right.
  const state = {
    rotorTypes: ["I", "II", "III"],
    ringSettings: [0, 0, 0],       // A=0..Z=25
    positions: [0, 0, 0],          // current window positions
    startPositions: [0, 0, 0],     // remembered start for Reset
    reflector: "B",
    plugboard: {},                 // letter -> swapped letter
  };

  // ---- Plugboard parsing ----
  const parsePlugboard = (raw) => {
    const map = {};
    const used = new Set();
    const errors = [];
    const pairs = raw.toUpperCase().split(/\s+/).filter(Boolean);
    for (const p of pairs) {
      if (!/^[A-Z]{2}$/.test(p)) { errors.push(`"${p}" is not a letter pair`); continue; }
      const [a, b] = p;
      if (a === b) { errors.push(`"${p}" cannot swap a letter with itself`); continue; }
      if (used.has(a) || used.has(b)) {
        errors.push(`"${p}" reuses a letter`);
        continue;
      }
      map[a] = b;
      map[b] = a;
      used.add(a); used.add(b);
    }
    return { map, errors };
  };

  const plugSwap = (c) => state.plugboard[c] || c;

  // ---- Rotor stepping (with double-step anomaly) ----
  const atNotch = (slot) => {
    const rotor = ROTORS[state.rotorTypes[slot]];
    return chr(state.positions[slot]) === rotor.notch;
  };

  const stepRotors = () => {
    // Standard Enigma I/M3 stepping rule:
    // - If middle rotor is at its notch, middle AND left step (double step).
    // - Else if right rotor is at its notch, middle steps.
    // - Right rotor always steps.
    const middleAtNotch = atNotch(1);
    const rightAtNotch = atNotch(2);

    if (middleAtNotch) {
      state.positions[0] = (state.positions[0] + 1) % 26;
      state.positions[1] = (state.positions[1] + 1) % 26;
    } else if (rightAtNotch) {
      state.positions[1] = (state.positions[1] + 1) % 26;
    }
    state.positions[2] = (state.positions[2] + 1) % 26;
  };

  // ---- Single-letter encryption through the machine ----
  // Signal path: plug → R rotor → M rotor → L rotor → reflector → L rotor (back) → M rotor (back) → R rotor (back) → plug
  const rotorForward = (slot, i) => {
    // Enter at position i of the rotor's input face.
    // Offset by position - ring, map through wiring, offset back.
    const rotor = ROTORS[state.rotorTypes[slot]];
    const offset = state.positions[slot] - state.ringSettings[slot];
    const entry = (i + offset + 26) % 26;
    const mapped = idx(rotor.wiring[entry]);
    return (mapped - offset + 26) % 26;
  };

  const rotorBackward = (slot, i) => {
    const rotor = ROTORS[state.rotorTypes[slot]];
    const offset = state.positions[slot] - state.ringSettings[slot];
    const entry = (i + offset + 26) % 26;
    // Find which input position maps to `entry` in the wiring.
    const mapped = rotor.wiring.indexOf(chr(entry));
    return (mapped - offset + 26) % 26;
  };

  const reflect = (i) => idx(REFLECTORS[state.reflector][i]);

  const encryptLetter = (c) => {
    if (!/[A-Z]/.test(c)) return c;
    stepRotors();
    let i = idx(plugSwap(c));
    i = rotorForward(2, i);
    i = rotorForward(1, i);
    i = rotorForward(0, i);
    i = reflect(i);
    i = rotorBackward(0, i);
    i = rotorBackward(1, i);
    i = rotorBackward(2, i);
    return plugSwap(chr(i));
  };

  const encryptMessage = (text) => {
    // Re-run with fresh positions from startPositions so the output is deterministic
    // given the current settings — don't accumulate state across keystrokes.
    state.positions = state.startPositions.slice();
    let out = "";
    for (const ch of text.toUpperCase()) {
      out += encryptLetter(ch);
    }
    return out;
  };

  // ---- DOM wiring ----
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // Populate ring selects A–Z
  $$(".ring-pick").forEach((sel) => {
    for (const c of ALPHABET) {
      const o = document.createElement("option");
      o.value = c; o.textContent = c;
      sel.appendChild(o);
    }
  });

  const readSettings = () => {
    $$(".rotor-pick").forEach((sel) => {
      state.rotorTypes[+sel.dataset.slot] = sel.value;
    });
    $$(".ring-pick").forEach((sel) => {
      state.ringSettings[+sel.dataset.slot] = idx(sel.value);
    });
    state.reflector = $("#reflector").value;
    const plug = parsePlugboard($("#plugboard").value);
    state.plugboard = plug.map;
    const statusEl = $("#plugboard-status");
    if (plug.errors.length) {
      statusEl.textContent = "Plugboard: " + plug.errors.join("; ");
      statusEl.style.color = "var(--accent-2)";
    } else {
      const pairCount = Object.keys(plug.map).length / 2;
      statusEl.textContent = pairCount ? `${pairCount} pair${pairCount > 1 ? "s" : ""} active.` : "";
      statusEl.style.color = "";
    }
  };

  const renderDisplays = () => {
    $$(".rotor-display").forEach((el) => {
      el.textContent = chr(state.positions[+el.dataset.slot]);
    });
  };

  const run = () => {
    readSettings();
    const input = $("#enigma-input").value;
    const output = encryptMessage(input);
    $("#enigma-output").value = output;
    // Show live rotor positions (post-message)
    renderDisplays();
    $("#enigma-status").textContent =
      `Rotors ${state.rotorTypes.join("-")}, rings ${state.ringSettings.map(chr).join("")}, start ${state.startPositions.map(chr).join("")}, now ${state.positions.map(chr).join("")}.`;
  };

  const setStart = (slot, newPos) => {
    state.startPositions[slot] = ((newPos % 26) + 26) % 26;
    state.positions[slot] = state.startPositions[slot];
    renderDisplays();
    run();
  };

  $$(".rotor-up").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = +btn.dataset.slot;
      setStart(s, state.startPositions[s] + 1);
    });
  });
  $$(".rotor-down").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = +btn.dataset.slot;
      setStart(s, state.startPositions[s] - 1);
    });
  });

  $$(".rotor-pick, .ring-pick, #reflector, #plugboard, #enigma-input").forEach((el) => {
    el.addEventListener("input", run);
    el.addEventListener("change", run);
  });

  $("#enigma-reset").addEventListener("click", () => {
    state.positions = state.startPositions.slice();
    renderDisplays();
    run();
  });

  $("#enigma-random").addEventListener("click", () => {
    const rotorNames = Object.keys(ROTORS);
    const picked = [];
    while (picked.length < 3) {
      const r = rotorNames[Math.floor(Math.random() * rotorNames.length)];
      if (!picked.includes(r)) picked.push(r);
    }
    $$(".rotor-pick").forEach((sel, i) => { sel.value = picked[i]; });
    $$(".ring-pick").forEach((sel) => {
      sel.value = ALPHABET[Math.floor(Math.random() * 26)];
    });
    for (let i = 0; i < 3; i++) {
      state.startPositions[i] = Math.floor(Math.random() * 26);
      state.positions[i] = state.startPositions[i];
    }
    renderDisplays();
    run();
  });

  $("#enigma-copy").addEventListener("click", async () => {
    const out = $("#enigma-output");
    try {
      await navigator.clipboard.writeText(out.value);
      const btn = $("#enigma-copy");
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy Output"), 1200);
    } catch {
      out.select();
      document.execCommand("copy");
    }
  });

  // Initialize
  readSettings();
  renderDisplays();
  run();
})();
