(() => {
  const PRIMES = [3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];

  const state = {
    step: 0,
    p: null, q: null, n: null, phi: null,
    e: null, d: null, m: null, c: null, decrypted: null,
  };

  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

  const isPrime = (n) => {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n < 4) return true;
    if (n % 2 === 0) return false;
    for (let i = 3; i * i <= n; i += 2) {
      if (n % i === 0) return false;
    }
    return true;
  };

  const modInverse = (a, m) => {
    let [oldR, r] = [a, m];
    let [oldS, s] = [1, 0];
    while (r !== 0) {
      const q = Math.floor(oldR / r);
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
    }
    if (oldR !== 1) return null;
    return ((oldS % m) + m) % m;
  };

  const modPow = (base, exp, mod) => {
    let result = 1n;
    let b = BigInt(base) % BigInt(mod);
    let e = BigInt(exp);
    const m = BigInt(mod);
    while (e > 0n) {
      if (e & 1n) result = (result * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(result);
  };

  const summaryEl = document.getElementById("rsa-summary");
  const stepEl = document.getElementById("rsa-step");
  const progressEl = document.getElementById("rsa-progress");
  const resetBtn = document.getElementById("rsa-reset");

  const renderSummary = () => {
    const items = [
      { label: "p", value: state.p, secret: true,  hint: "first prime (secret)" },
      { label: "q", value: state.q, secret: true,  hint: "second prime (secret)" },
      { label: "N", value: state.n, secret: false, hint: "p × q (public)" },
      { label: "φ", value: state.phi, secret: true, hint: "(p−1)(q−1) (secret)" },
      { label: "e", value: state.e, secret: false, hint: "encrypt exponent (public)" },
      { label: "d", value: state.d, secret: true,  hint: "decrypt exponent (SECRET!)" },
    ];
    summaryEl.innerHTML = items.map((it) => `
      <div class="rsa-pill ${it.secret ? "secret" : "public"} ${it.value == null ? "empty" : ""}">
        <div class="rsa-pill-label">${it.label}</div>
        <div class="rsa-pill-value">${it.value == null ? "—" : it.value}</div>
        <div class="rsa-pill-hint">${it.hint}</div>
      </div>
    `).join("");
  };

  const renderProgress = () => {
    const total = STEPS.length;
    progressEl.innerHTML = STEPS.map((_, i) => {
      const cls = i < state.step ? "done" : i === state.step ? "active" : "future";
      return `<div class="rsa-dot ${cls}" title="Step ${i + 1}"></div>`;
    }).join("");
  };

  const goTo = (i) => {
    state.step = Math.max(0, Math.min(STEPS.length - 1, i));
    render();
  };

  const STEPS = [
    // ----- Step 0: Welcome -----
    {
      title: "The Big Idea",
      render: (root) => {
        root.innerHTML = `
          <p>Pretend you want your friends to send you secret messages. You give everyone a magic padlock. They can <em>close</em> the padlock around their message — but only YOU have the key to open it.</p>
          <p>RSA is a way to make that padlock out of <strong>numbers</strong>. Here's how it works:</p>
          <ul class="rsa-list">
            <li>You pick two prime numbers and keep them secret.</li>
            <li>You multiply them to get a big number. That's the padlock.</li>
            <li>Some special math turns the two secret primes into a key.</li>
            <li>The padlock can lock messages. Only the key can unlock them.</li>
          </ul>
          <p>The cool part: <strong>even if someone steals your padlock</strong>, they can't figure out the key — because un-multiplying a huge number into its two primes is REALLY hard.</p>
          <button class="rsa-next">Let's build one →</button>
        `;
        root.querySelector(".rsa-next").addEventListener("click", () => goTo(1));
      },
    },

    // ----- Step 1: Pick p and q -----
    {
      title: "Step 1 — Pick two prime numbers",
      render: (root) => {
        root.innerHTML = `
          <p>A <strong>prime number</strong> is a number that can only be divided evenly by 1 and itself. Like 7 — nothing else fits into 7 except 1 and 7.</p>
          <p>Pick two different primes. Type in your own, or grab one from the suggestions. Real RSA uses HUGE primes (hundreds of digits!), but small ones keep the math easy.</p>
          <div class="rsa-row">
            <label class="rsa-field">
              <span>First prime (p)</span>
              <input type="number" id="rsa-p" min="2" placeholder="any prime" value="${state.p ?? ""}" />
            </label>
            <label class="rsa-field">
              <span>Second prime (q)</span>
              <input type="number" id="rsa-q" min="2" placeholder="any prime" value="${state.q ?? ""}" />
            </label>
          </div>
          <div class="rsa-suggest">
            <span class="rsa-suggest-label">Need ideas?</span>
            ${PRIMES.map((p) => `<button class="rsa-chip" data-prime="${p}">${p}</button>`).join("")}
          </div>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const pInp = root.querySelector("#rsa-p");
        const qInp = root.querySelector("#rsa-q");
        const fb = root.querySelector("#rsa-fb");
        const next = root.querySelector(".rsa-next");
        const validate = () => {
          const pv = parseInt(pInp.value, 10);
          const qv = parseInt(qInp.value, 10);
          state.p = Number.isFinite(pv) ? pv : null;
          state.q = Number.isFinite(qv) ? qv : null;
          const pOk = state.p != null && isPrime(state.p);
          const qOk = state.q != null && isPrime(state.q);
          if (state.p != null && !pOk) {
            fb.textContent = `${state.p} isn't prime — try another number.`;
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          } else if (state.q != null && !qOk) {
            fb.textContent = `${state.q} isn't prime — try another number.`;
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          } else if (pOk && qOk && state.p === state.q) {
            fb.textContent = "Pick TWO different primes — they have to be different!";
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          } else if (pOk && qOk) {
            fb.textContent = `Nice! You picked p = ${state.p} and q = ${state.q}. Shhhh — keep them secret!`;
            fb.className = "rsa-feedback good";
            next.disabled = false;
          } else {
            fb.textContent = "";
            next.disabled = true;
          }
          renderSummary();
        };
        pInp.addEventListener("input", validate);
        qInp.addEventListener("input", validate);
        root.querySelectorAll(".rsa-chip").forEach((btn) => {
          btn.addEventListener("click", () => {
            const v = btn.dataset.prime;
            const target = document.activeElement === qInp ? qInp : (!pInp.value ? pInp : qInp);
            target.value = v;
            validate();
            target.focus();
          });
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(0));
        next.addEventListener("click", () => goTo(2));
        validate();
      },
    },

    // ----- Step 2: Compute N -----
    {
      title: "Step 2 — Multiply them to make N",
      render: (root) => {
        root.innerHTML = `
          <p>Now multiply p and q together. We call this number <strong>N</strong>. This is part of your padlock — anyone is allowed to see it!</p>
          <p>You picked <strong>p = ${state.p}</strong> and <strong>q = ${state.q}</strong>.</p>
          <p>What's ${state.p} × ${state.q}?</p>
          <div class="rsa-row">
            <label class="rsa-field">
              <span>N = p × q</span>
              <input type="number" id="rsa-n" placeholder="type the answer" />
            </label>
            <button id="rsa-n-compute" class="ghost-btn">Or just compute it for me</button>
          </div>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const correct = state.p * state.q;
        const inp = root.querySelector("#rsa-n");
        const fb = root.querySelector("#rsa-fb");
        const next = root.querySelector(".rsa-next");
        const check = () => {
          const v = parseInt(inp.value, 10);
          if (v === correct) {
            state.n = correct;
            fb.textContent = `Yes! N = ${correct}. That's part of your padlock.`;
            fb.className = "rsa-feedback good";
            next.disabled = false;
            renderSummary();
          } else if (inp.value) {
            fb.textContent = `Not quite — try again. (${state.p} × ${state.q})`;
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          }
        };
        inp.addEventListener("input", check);
        root.querySelector("#rsa-n-compute").addEventListener("click", () => {
          inp.value = correct;
          check();
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(1));
        next.addEventListener("click", () => goTo(3));
      },
    },

    // ----- Step 3: Compute phi -----
    {
      title: "Step 3 — The secret number φ",
      render: (root) => {
        root.innerHTML = `
          <p>Here's a secret number only YOU can easily figure out: take (p − 1) times (q − 1). We call it <strong>φ</strong> (pronounced "fee"). This is the trapdoor — the bit that makes RSA work.</p>
          <p>Anyone who only sees N would first have to figure out which two primes multiply to N before they could find φ. When N is small (like yours), that's easy. When N has hundreds of digits, it could take a supercomputer longer than the age of the universe!</p>
          <p>You have <strong>p = ${state.p}</strong> and <strong>q = ${state.q}</strong>.</p>
          <p>What's (${state.p} − 1) × (${state.q} − 1)?</p>
          <div class="rsa-row">
            <label class="rsa-field">
              <span>φ = (p − 1)(q − 1)</span>
              <input type="number" id="rsa-phi" placeholder="type the answer" />
            </label>
            <button id="rsa-phi-compute" class="ghost-btn">Compute it for me</button>
          </div>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const correct = (state.p - 1) * (state.q - 1);
        const inp = root.querySelector("#rsa-phi");
        const fb = root.querySelector("#rsa-fb");
        const next = root.querySelector(".rsa-next");
        const check = () => {
          const v = parseInt(inp.value, 10);
          if (v === correct) {
            state.phi = correct;
            fb.textContent = `Got it! φ = ${correct}. Keep it secret!`;
            fb.className = "rsa-feedback good";
            next.disabled = false;
            renderSummary();
          } else if (inp.value) {
            fb.textContent = "Close — try again.";
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          }
        };
        inp.addEventListener("input", check);
        root.querySelector("#rsa-phi-compute").addEventListener("click", () => {
          inp.value = correct;
          check();
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(2));
        next.addEventListener("click", () => goTo(4));
      },
    },

    // ----- Step 4: Pick e -----
    {
      title: "Step 4 — Pick the public exponent e",
      render: (root) => {
        const valid = [];
        const MAX_SHOW = 60;
        for (let v = 2; v < state.phi && valid.length < MAX_SHOW; v++) {
          if (gcd(v, state.phi) === 1) valid.push(v);
        }
        root.innerHTML = `
          <p>Now we pick a number <strong>e</strong>. This is the OTHER half of your padlock. The pair (N, e) is your padlock — share it with anyone!</p>
          <p>The rule for e: it has to "share nothing" with φ. That means the only number that divides both e and φ evenly is 1. (Math people call this "coprime".)</p>
          <p>Your φ is <strong>${state.phi}</strong>. Here are the numbers that work — pick any one, or type your own:</p>
          <div class="rsa-suggest">
            ${valid.map((v) => `<button class="rsa-chip" data-e="${v}">${v}</button>`).join("")}
            ${valid.length === MAX_SHOW ? `<span class="rsa-suggest-label">…and more</span>` : ""}
          </div>
          <div class="rsa-row">
            <label class="rsa-field">
              <span>e</span>
              <input type="number" id="rsa-e" placeholder="type a number" min="2" value="${state.e ?? ""}" />
            </label>
          </div>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const inp = root.querySelector("#rsa-e");
        const fb = root.querySelector("#rsa-fb");
        const next = root.querySelector(".rsa-next");
        const check = () => {
          const v = parseInt(inp.value, 10);
          if (!v || v < 2) { fb.textContent = ""; next.disabled = true; return; }
          if (v >= state.phi) {
            fb.textContent = `e has to be smaller than φ (${state.phi}).`;
            fb.className = "rsa-feedback bad";
            next.disabled = true;
            return;
          }
          const g = gcd(v, state.phi);
          if (g === 1) {
            state.e = v;
            fb.textContent = `Perfect! e = ${v} shares nothing with φ = ${state.phi}. That works!`;
            fb.className = "rsa-feedback good";
            next.disabled = false;
            renderSummary();
          } else {
            fb.textContent = `Oops — ${v} and ${state.phi} both share the factor ${g}. Pick a different e.`;
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          }
        };
        inp.addEventListener("input", check);
        root.querySelectorAll(".rsa-chip").forEach((btn) => {
          btn.addEventListener("click", () => {
            inp.value = btn.dataset.e;
            check();
          });
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(3));
        next.addEventListener("click", () => goTo(5));
        check();
      },
    },

    // ----- Step 5: Find d -----
    {
      title: "Step 5 — Find your secret key d",
      render: (root) => {
        const correct = modInverse(state.e, state.phi);
        root.innerHTML = `
          <p>Now for the KEY. The key is a number <strong>d</strong> that has a special partnership with e: when you multiply e × d and divide by φ, the remainder must be exactly 1.</p>
          <p>In math symbols: <code>e × d mod φ = 1</code>.</p>
          <p>You have <strong>e = ${state.e}</strong> and <strong>φ = ${state.phi}</strong>. Try a guess, or just have the computer find it.</p>
          <div class="rsa-row">
            <label class="rsa-field">
              <span>d</span>
              <input type="number" id="rsa-d" placeholder="try a number" />
            </label>
            <button id="rsa-d-compute" class="ghost-btn">Find d for me</button>
          </div>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <p class="rsa-feedback warn">⚠️ d is your SECRET KEY. Never share it!</p>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const inp = root.querySelector("#rsa-d");
        const fb = root.querySelector("#rsa-fb");
        const next = root.querySelector(".rsa-next");
        const check = () => {
          const v = parseInt(inp.value, 10);
          if (!v) { fb.textContent = ""; next.disabled = true; return; }
          if ((state.e * v) % state.phi === 1) {
            state.d = v;
            fb.textContent = `Magic! ${state.e} × ${v} = ${state.e * v}, and ${state.e * v} mod ${state.phi} = 1. That's your key.`;
            fb.className = "rsa-feedback good";
            next.disabled = false;
            renderSummary();
          } else {
            fb.textContent = `Not yet — ${state.e} × ${v} mod ${state.phi} = ${(state.e * v) % state.phi}. We need 1.`;
            fb.className = "rsa-feedback bad";
            next.disabled = true;
          }
        };
        inp.addEventListener("input", check);
        root.querySelector("#rsa-d-compute").addEventListener("click", () => {
          inp.value = correct;
          check();
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(4));
        next.addEventListener("click", () => goTo(6));
      },
    },

    // ----- Step 6: Encrypt -----
    {
      title: "Step 6 — Lock a message",
      render: (root) => {
        root.innerHTML = `
          <p>Time to use your padlock! Pretend a friend wants to send you a secret number. They only need your padlock: <strong>N = ${state.n}</strong> and <strong>e = ${state.e}</strong>.</p>
          <p>To lock the message <strong>m</strong>, your friend computes <code>c = m<sup>e</sup> mod N</code>. (Translation: raise m to the power e, then take the remainder when you divide by N.)</p>
          <p>Pick any whole number smaller than N (${state.n}) to be the secret message.</p>
          <div class="rsa-row">
            <label class="rsa-field">
              <span>Message m</span>
              <input type="number" id="rsa-m" placeholder="any number < ${state.n}" min="0" max="${state.n - 1}" />
            </label>
            <button id="rsa-encrypt" class="ghost-btn" disabled>Lock it! 🔒</button>
          </div>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <div id="rsa-c-display"></div>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const inp = root.querySelector("#rsa-m");
        const enc = root.querySelector("#rsa-encrypt");
        const fb = root.querySelector("#rsa-fb");
        const disp = root.querySelector("#rsa-c-display");
        const next = root.querySelector(".rsa-next");
        inp.addEventListener("input", () => {
          const v = parseInt(inp.value, 10);
          enc.disabled = !(v >= 0 && v < state.n);
          fb.textContent = "";
          disp.innerHTML = "";
          next.disabled = true;
        });
        enc.addEventListener("click", () => {
          const m = parseInt(inp.value, 10);
          const c = modPow(m, state.e, state.n);
          state.m = m;
          state.c = c;
          fb.textContent = `${m}^${state.e} mod ${state.n} = ${c}`;
          fb.className = "rsa-feedback good";
          disp.innerHTML = `
            <div class="rsa-result">
              <div>🔒 Locked! Ciphertext c = <strong>${c}</strong></div>
              <div class="muted">Your friend sends this to you. If anyone intercepts c, they can't read it without d.</div>
            </div>
          `;
          next.disabled = false;
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(5));
        next.addEventListener("click", () => goTo(7));
      },
    },

    // ----- Step 7: Decrypt -----
    {
      title: "Step 7 — Unlock with your secret key",
      render: (root) => {
        root.innerHTML = `
          <p>You got the ciphertext <strong>c = ${state.c}</strong>. Now use your secret key <strong>d = ${state.d}</strong> to unlock it.</p>
          <p>The formula: <code>m = c<sup>d</sup> mod N</code>. Raise c to the power d, then take the remainder when divided by N.</p>
          <button id="rsa-decrypt" class="ghost-btn">Unlock it! 🔓</button>
          <p class="rsa-feedback" id="rsa-fb"></p>
          <div id="rsa-m-display"></div>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next" disabled>Next →</button>
          </div>
        `;
        const fb = root.querySelector("#rsa-fb");
        const disp = root.querySelector("#rsa-m-display");
        const next = root.querySelector(".rsa-next");
        root.querySelector("#rsa-decrypt").addEventListener("click", () => {
          const m = modPow(state.c, state.d, state.n);
          state.decrypted = m;
          fb.textContent = `${state.c}^${state.d} mod ${state.n} = ${m}`;
          fb.className = "rsa-feedback good";
          const matched = m === state.m;
          disp.innerHTML = `
            <div class="rsa-result">
              <div>🔓 Unlocked! Message m = <strong>${m}</strong></div>
              <div class="muted">${matched
                ? `That matches the original message (${state.m}). The padlock works!`
                : `Hmm, that doesn't match the original (${state.m}). Something went wrong upstream.`}</div>
            </div>
          `;
          next.disabled = false;
        });
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(6));
        next.addEventListener("click", () => goTo(8));
      },
    },

    // ----- Step 8: Wrap up -----
    {
      title: "You did it! 🎉",
      render: (root) => {
        root.innerHTML = `
          <p>You built a working RSA padlock and used it. Here's the recap:</p>
          <ul class="rsa-list">
            <li><strong>Padlock (public):</strong> N = ${state.n}, e = ${state.e}. Anyone can have these.</li>
            <li><strong>Key (secret):</strong> d = ${state.d}. Only you know this.</li>
            <li><strong>Trapdoor:</strong> p = ${state.p}, q = ${state.q}, φ = ${state.phi}. Anyone who finds these can compute d.</li>
          </ul>
          <p>The reason real RSA is safe: those primes p and q have hundreds of digits. Multiplying them is fast. <strong>Un-multiplying</strong> N back into p and q would take so long that the universe would end first.</p>
          <p>Every time you visit a website with a padlock icon (🔒), some version of this math is keeping your stuff safe.</p>
          <div class="rsa-step-buttons">
            <button class="rsa-prev">← Back</button>
            <button class="rsa-next">Try again with new primes</button>
          </div>
        `;
        root.querySelector(".rsa-prev").addEventListener("click", () => goTo(7));
        root.querySelector(".rsa-next").addEventListener("click", () => {
          resetAll();
        });
      },
    },
  ];

  const render = () => {
    const step = STEPS[state.step];
    stepEl.innerHTML = `<h3 class="rsa-step-title">${step.title}</h3><div class="rsa-step-body"></div>`;
    step.render(stepEl.querySelector(".rsa-step-body"));
    renderSummary();
    renderProgress();
  };

  const resetAll = () => {
    state.step = 0;
    state.p = state.q = state.n = state.phi = null;
    state.e = state.d = state.m = state.c = state.decrypted = null;
    render();
  };

  resetBtn.addEventListener("click", resetAll);
  render();
})();
