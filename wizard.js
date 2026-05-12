(() => {
  const STEPS = {
    frequency: [
      {
        title: "Welcome to the Frequency Game!",
        body: "This game teaches you to crack ciphers using letter frequencies. You'll get a scrambled message and figure out the original.",
      },
      {
        selector: "#cipher-type",
        title: "Pick a cipher",
        body: "Caesar shifts every letter by the same amount. Vigenère uses a repeating keyword — harder, but the same ideas apply.",
      },
      {
        selector: "#puzzle",
        title: "Pick a puzzle",
        body: "Each puzzle is a different English message, encrypted for you.",
      },
      {
        selector: "#ciphertext",
        title: "Ciphertext",
        body: "This is the scrambled message. Your job is to figure out what it originally said.",
      },
      {
        selector: "#guess-grid",
        title: "Your guesses (Caesar)",
        body: "Each column is a cipher letter with how often it shows up. Type your guess for what plaintext letter it stands for. Because Caesar shifts every letter the same way, filling in ONE box autofills the rest!",
      },
      {
        selector: "#freq-hint",
        title: "Frequency hint",
        body: "In English, 'E' is the most common letter, then 'T', 'A', 'O'… Compare these percentages to the ones above your guess boxes — the most common ciphertext letter is probably 'E'.",
      },
      {
        selector: "#decoded",
        title: "Your decoding",
        body: "As you fill in guesses, the message gets decoded here. When it reads like English, you've cracked it!",
      },
      {
        title: "Try Vigenère next",
        body: "Once you're comfortable, switch the cipher to Vigenère. You'll guess a repeating keyword instead — there's a 'Try' button under each box that suggests the most likely key letter.",
      },
    ],
    rsa: [
      {
        title: "Welcome to Learn RSA!",
        body: "RSA is a way to make padlocks out of math. Anyone can lock a message with your padlock, but only YOU can unlock it. We'll build one together, step by step.",
      },
      {
        selector: "#rsa-summary",
        title: "Your numbers",
        body: "These boxes track the numbers as you build them. Blue ones are PUBLIC (anyone can see). Purple ones are SECRET (only you).",
      },
      {
        selector: "#rsa-step",
        title: "The current step",
        body: "Read what each step says, do the thing, then click Next. Don't worry — there are 'compute for me' buttons if the math gets sticky.",
      },
      {
        selector: "#rsa-progress",
        title: "Progress",
        body: "These dots show how far you've come. Take your time — by the end you'll have encrypted and decrypted a real message with real RSA math!",
      },
    ],
    widget: [
      {
        title: "Welcome to the Cipher Widget!",
        body: "This is a sandbox for trying out classic ciphers. Type a message, pick a cipher, and see it encrypted (or decrypted) in real time.",
      },
      {
        selector: "#cipher",
        title: "Pick a cipher",
        body: "Caesar shifts every letter by a fixed amount. Vigenère uses a repeating keyword. Rail Fence zig-zags the letters across multiple lines.",
      },
      {
        selector: "#mode",
        title: "Encrypt or decrypt",
        body: "Encrypt turns your message into ciphertext. Decrypt turns ciphertext back into the original — as long as you use the same settings.",
      },
      {
        selector: "#shift-wrap",
        title: "Cipher settings",
        body: "Each cipher has its own setting: Caesar needs a shift number, Vigenère needs a keyword, Rail Fence needs how many rails. The setting shown here changes with the cipher you pick.",
      },
      {
        selector: "#input",
        title: "Type your message",
        body: "Whatever you type here gets encrypted (or decrypted) instantly. Try changing the shift or keyword and watch the output update.",
      },
      {
        selector: "#output",
        title: "See the result",
        body: "The encoded (or decoded) message appears here. Try encrypting a message, then switch Mode to Decrypt and paste the output into the input — you'll get the original back.",
      },
    ],
    enigma: [
      {
        title: "Welcome to the Enigma Simulator!",
        body: "Enigma was a real WWII encryption machine. Type a message and watch each letter get scrambled by rotors, a reflector, and a plugboard.",
      },
      {
        selector: ".enigma-rotors",
        title: "Rotors",
        body: "Three rotors do most of the work. Each rotor scrambles one letter into another. The rightmost rotor advances every keystroke; the middle every 26, the left every 676 — like an odometer.",
      },
      {
        selector: ".rotor-col:nth-child(1) .rotor-pick",
        title: "Pick the wiring",
        body: "There were 5 real rotor designs (I–V). Each one wires the alphabet differently. The choice of which rotors and what order is part of the daily 'key'.",
      },
      {
        selector: ".rotor-col:nth-child(1) .rotor-window",
        title: "Starting position",
        body: "This shows the current letter showing in each rotor's window. You set this before sending a message — both sender and receiver had to start in the same position.",
      },
      {
        selector: "#reflector",
        title: "Reflector",
        body: "After passing through the three rotors, the signal hits a reflector and bounces back through them again. This made Enigma self-inverse: the same settings encrypt AND decrypt!",
      },
      {
        selector: "#plugboard",
        title: "Plugboard",
        body: "Before and after the rotors, pairs of letters get swapped. Type pairs like 'AB CD EF' — A↔B, C↔D, etc. This added enormous extra complexity.",
      },
      {
        selector: "#enigma-input",
        title: "Type your message",
        body: "Type here and watch the output. To decrypt, set the rotors back to the original starting position and type the ciphertext — Enigma will spit out the original message.",
      },
      {
        title: "You're ready!",
        body: "Try typing 'HELLO', then reset rotors and type the encrypted output. You'll get HELLO back. Open the wizard anytime from the ? button in the corner.",
      },
    ],
  };

  const STORAGE_PREFIX = "wizard-seen:";

  const escHtml = (s) => s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const run = (steps) => {
    let i = 0;

    const backdrop = document.createElement("div");
    backdrop.className = "wiz-backdrop";

    const ring = document.createElement("div");
    ring.className = "wiz-ring";

    const card = document.createElement("div");
    card.className = "wiz-card";

    document.body.appendChild(backdrop);
    document.body.appendChild(ring);
    document.body.appendChild(card);

    const cleanup = () => {
      backdrop.remove();
      ring.remove();
      card.remove();
      window.removeEventListener("resize", render);
      window.removeEventListener("scroll", render, true);
      document.removeEventListener("keydown", onKey);
    };

    const onKey = (e) => {
      if (e.key === "Escape") cleanup();
      else if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prev();
    };

    const next = () => { if (i < steps.length - 1) { i++; render(); } else cleanup(); };
    const prev = () => { if (i > 0) { i--; render(); } };

    const positionCard = (target) => {
      const margin = 16;
      const cw = card.offsetWidth;
      const ch = card.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (!target) {
        card.style.left = `${(vw - cw) / 2}px`;
        card.style.top = `${(vh - ch) / 2}px`;
        return;
      }
      const r = target.getBoundingClientRect();
      let top = r.bottom + margin;
      if (top + ch > vh - margin) top = r.top - ch - margin;
      if (top < margin) top = margin;
      let left = r.left + r.width / 2 - cw / 2;
      if (left + cw > vw - margin) left = vw - cw - margin;
      if (left < margin) left = margin;
      card.style.left = `${left}px`;
      card.style.top = `${top}px`;
    };

    const render = () => {
      const step = steps[i];
      const target = step.selector ? document.querySelector(step.selector) : null;

      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        const r = target.getBoundingClientRect();
        ring.style.display = "block";
        ring.style.left = `${r.left - 6}px`;
        ring.style.top = `${r.top - 6}px`;
        ring.style.width = `${r.width + 12}px`;
        ring.style.height = `${r.height + 12}px`;
      } else {
        ring.style.display = "none";
      }

      card.innerHTML = `
        <div class="wiz-step">Step ${i + 1} of ${steps.length}</div>
        <h3 class="wiz-title">${escHtml(step.title)}</h3>
        <p class="wiz-body">${escHtml(step.body)}</p>
        <div class="wiz-buttons">
          <button class="wiz-skip">Skip</button>
          <div class="wiz-nav">
            <button class="wiz-prev" ${i === 0 ? "disabled" : ""}>Back</button>
            <button class="wiz-next">${i === steps.length - 1 ? "Done" : "Next"}</button>
          </div>
        </div>
      `;
      card.querySelector(".wiz-next").addEventListener("click", next);
      card.querySelector(".wiz-prev").addEventListener("click", prev);
      card.querySelector(".wiz-skip").addEventListener("click", cleanup);
      positionCard(target);
    };

    window.addEventListener("resize", render);
    window.addEventListener("scroll", render, true);
    document.addEventListener("keydown", onKey);
    render();
  };

  const init = () => {
    const pageKey = document.body.dataset.wizard;
    if (!pageKey || !STEPS[pageKey]) return;

    const btn = document.createElement("button");
    btn.className = "wiz-help-btn";
    btn.title = "Open tutorial";
    btn.textContent = "? Tutorial";
    btn.addEventListener("click", () => run(STEPS[pageKey]));
    document.body.appendChild(btn);

    const seenKey = STORAGE_PREFIX + pageKey;
    if (!localStorage.getItem(seenKey)) {
      try { localStorage.setItem(seenKey, "1"); } catch (_) {}
      setTimeout(() => run(STEPS[pageKey]), 400);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
