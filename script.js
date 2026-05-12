(() => {
  const $ = (id) => document.getElementById(id);
  const cipherSel = $("cipher");
  const modeSel = $("mode");
  const shiftWrap = $("shift-wrap");
  const keyWrap = $("key-wrap");
  const railsWrap = $("rails-wrap");
  const shiftIn = $("shift");
  const keyIn = $("key");
  const railsIn = $("rails");
  const input = $("input");
  const output = $("output");
  const note = $("note");
  const copyBtn = $("copy");

  // ---------- Caesar ----------
  const caesar = (text, shift, decrypt) => {
    const s = decrypt ? -shift : shift;
    return text.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + s) % 26 + 26) % 26 + base);
    });
  };

  // ---------- Atbash ----------
  const atbash = (text) =>
    text.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(25 - (c.charCodeAt(0) - base) + base);
    });

  // ---------- Vigenère ----------
  const vigenere = (text, key, decrypt) => {
    const k = (key || "").replace(/[^a-zA-Z]/g, "").toUpperCase();
    if (!k) return text;
    let j = 0;
    return text.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      let shift = k.charCodeAt(j % k.length) - 65;
      if (decrypt) shift = -shift;
      j++;
      return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26 + 26) % 26 + base);
    });
  };

  // ---------- Rail Fence ----------
  const railFenceEncrypt = (text, rails) => {
    if (rails < 2) return text;
    const rows = Array.from({ length: rails }, () => []);
    let r = 0, dir = 1;
    for (const ch of text) {
      rows[r].push(ch);
      if (r === 0) dir = 1;
      else if (r === rails - 1) dir = -1;
      r += dir;
    }
    return rows.map((row) => row.join("")).join("");
  };
  const railFenceDecrypt = (text, rails) => {
    if (rails < 2) return text;
    const n = text.length;
    const pattern = [];
    let r = 0, dir = 1;
    for (let i = 0; i < n; i++) {
      pattern.push(r);
      if (r === 0) dir = 1;
      else if (r === rails - 1) dir = -1;
      r += dir;
    }
    const counts = Array(rails).fill(0);
    pattern.forEach((p) => counts[p]++);
    const rowStrings = [];
    let idx = 0;
    for (let i = 0; i < rails; i++) {
      rowStrings.push(text.slice(idx, idx + counts[i]));
      idx += counts[i];
    }
    const rowPos = Array(rails).fill(0);
    let out = "";
    for (let i = 0; i < n; i++) {
      const row = pattern[i];
      out += rowStrings[row][rowPos[row]++];
    }
    return out;
  };

  // ---------- Morse ----------
  const morseMap = {
    A:".-", B:"-...", C:"-.-.", D:"-..", E:".", F:"..-.", G:"--.", H:"....",
    I:"..", J:".---", K:"-.-", L:".-..", M:"--", N:"-.", O:"---", P:".--.",
    Q:"--.-", R:".-.", S:"...", T:"-", U:"..-", V:"...-", W:".--", X:"-..-",
    Y:"-.--", Z:"--..",
    0:"-----",1:".----",2:"..---",3:"...--",4:"....-",5:".....",6:"-....",7:"--...",8:"---..",9:"----.",
    ".":".-.-.-", ",":"--..--", "?":"..--..", "'":".----.", "!":"-.-.--",
    "/":"-..-.", "(":"-.--.", ")":"-.--.-", "&":".-...", ":":"---...",
    ";":"-.-.-.", "=":"-...-", "+":".-.-.", "-":"-....-", "_":"..--.-",
    "\"":".-..-.", "$":"...-..-", "@":".--.-."
  };
  const morseReverse = Object.fromEntries(Object.entries(morseMap).map(([k, v]) => [v, k]));
  const toMorse = (text) =>
    text.toUpperCase().split("").map((c) => {
      if (c === " ") return "/";
      return morseMap[c] || "";
    }).filter(Boolean).join(" ");
  const fromMorse = (text) =>
    text.trim().split(/\s+/).map((tok) => {
      if (tok === "/") return " ";
      return morseReverse[tok] || "";
    }).join("");

  // ---------- Base64 ----------
  const toBase64 = (text) => {
    try { return btoa(unescape(encodeURIComponent(text))); }
    catch { return ""; }
  };
  const fromBase64 = (text) => {
    try { return decodeURIComponent(escape(atob(text.replace(/\s+/g, "")))); }
    catch { return "[invalid Base64]"; }
  };

  // ---------- Binary ----------
  const toBinary = (text) =>
    Array.from(text).map((c) =>
      c.charCodeAt(0).toString(2).padStart(8, "0")
    ).join(" ");
  const fromBinary = (text) =>
    text.trim().split(/\s+/).map((b) => {
      const n = parseInt(b, 2);
      return Number.isNaN(n) ? "" : String.fromCharCode(n);
    }).join("");

  // ---------- Reverse ----------
  const reverse = (text) => Array.from(text).reverse().join("");

  // ---------- Dispatcher ----------
  const process = () => {
    const cipher = cipherSel.value;
    const decrypt = modeSel.value === "decrypt";
    const text = input.value;
    let result = "";
    let msg = "";

    switch (cipher) {
      case "caesar": {
        const n = parseInt(shiftIn.value, 10) || 0;
        result = caesar(text, n, decrypt);
        msg = `The Caesar cipher works like this: You pick your message (A in our example), pick a shift (A number to shift all letters by, 3 in our example) and bump every letter in the message forwards the shift. (A shifted forwards 3 times is D.) You are using the Caesar cipher with shift ${n}. Only letters are shifted; spaces and punctuation stay the same.`;
        break;
      }
      case "rot13":
        result = caesar(text, 13, false);
        msg = "ROT13 shifts every letter by 13. Applying it twice returns the original.";
        break;
      case "atbash":
        result = atbash(text);
        msg = "Atbash reflects A↔Z, B↔Y, etc. It is its own inverse.";
        break;
      case "vigenere":
        result = vigenere(text, keyIn.value, decrypt);
        msg = "Vigenère is complex. How it works is you pick a keyword (HI), pick a message (HELLO), and then write the keyword above the message (write HIHIHIHIHI... on the top and write HELLO underneath it.) Then, shift forwards the message based on the keyword (H is the 8th letter and I is the ninth. So, we shift forwards the first message letter by 8, the second message letter by 9, the third letter by 8, and so on.) We get: OMSTV.";
        break;
      case "railfence": {
        const r = Math.max(2, parseInt(railsIn.value, 10) || 2);
        result = decrypt ? railFenceDecrypt(text, r) : railFenceEncrypt(text, r);
        msg = `The Rail Fence is easy and fast. Write your message like so: if the message is HELLO, write H in a top row, E in a bottom row, L in the top row, L in the bottom row, and O in the top row. Then, take the bottom row and tack it onto the end of the top row, getting HLOEL. You're using Rail Fence transposition across ${r} rails.`;
        break;
      }
      case "morse":
        result = decrypt ? fromMorse(text) : toMorse(text);
        msg = "Morse: letters separated by spaces, words separated by '/'.";
        break;
      case "base64":
        result = decrypt ? fromBase64(text) : toBase64(text);
        msg = "Base64 is an encoding, not encryption — anyone can decode it.";
        break;
      case "binary":
        result = decrypt ? fromBinary(text) : toBinary(text);
        msg = "Each character encoded as its 8-bit ASCII value.";
        break;
      case "reverse":
        result = reverse(text);
        msg = "Reversed character order.";
        break;
    }
    output.value = result;
    note.textContent = msg;
  };

  // ---------- UI visibility ----------
  const updateVisibility = () => {
    const c = cipherSel.value;
    shiftWrap.classList.toggle("hidden", c !== "caesar");
    keyWrap.classList.toggle("hidden", c !== "vigenere");
    railsWrap.classList.toggle("hidden", c !== "railfence");

    // Modes that are their own inverse — hide mode selector's effect conceptually
    const selfInverse = c === "rot13" || c === "atbash" || c === "reverse";
    modeSel.disabled = selfInverse;
    if (selfInverse) modeSel.value = "encrypt";
  };

  [cipherSel, modeSel, shiftIn, keyIn, railsIn, input].forEach((el) => {
    el.addEventListener("input", () => { updateVisibility(); process(); });
    el.addEventListener("change", () => { updateVisibility(); process(); });
  });

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      copyBtn.textContent = "Copied!";
      setTimeout(() => (copyBtn.textContent = "Copy Output"), 1200);
    } catch {
      output.select();
      document.execCommand("copy");
    }
  });

  updateVisibility();
  process();
})();
