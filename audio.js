(function (root) {
  "use strict";

  // [fundamental Hz, oscillator wave, noise mix, duration s, frequency slide Hz]
  // Every currently implemented character has a unique fundamental frequency and
  // timbre. This is deliberately crude: no samples or build step are needed.
  var CHARACTER_SFX = {
    herta: [196.00, "sine", 0.18, 0.14, -20],
    firefly: [207.65, "sawtooth", 0.32, 0.18, 60],
    aglaea: [220.00, "triangle", 0.18, 0.16, 10],
    huohuo: [233.08, "triangle", 0.16, 0.15, -15],
    tribbie: [246.94, "sine", 0.12, 0.17, 20],
    jiaoqiu: [261.63, "sawtooth", 0.24, 0.16, -25],
    feixiao: [277.18, "triangle", 0.20, 0.13, 80],
    jade: [293.66, "sine", 0.18, 0.14, -10],
    rappa: [311.13, "square", 0.26, 0.16, 90],
    dahlia: [329.63, "triangle", 0.15, 0.18, 15],
    mydei: [349.23, "sawtooth", 0.28, 0.17, -40],
    cipher: [369.99, "square", 0.22, 0.13, 70],
    yaoguang: [392.00, "square", 0.16, 0.15, 120],
    rin: [415.30, "sawtooth", 0.28, 0.16, 50],
    march7th: [440.00, "triangle", 0.14, 0.13, 35],
    asta: [466.16, "square", 0.20, 0.14, -30],
    sampo: [493.88, "triangle", 0.22, 0.16, 60],
    qingque: [523.25, "sine", 0.12, 0.15, -20],
    tingyun: [554.37, "square", 0.16, 0.14, 80],
    blade: [587.33, "sawtooth", 0.26, 0.18, -50],
    moze: [622.25, "square", 0.20, 0.12, 110],
    gallagher: [659.25, "sawtooth", 0.30, 0.16, -30],
    kafka: [698.46, "square", 0.22, 0.15, 100],
    ruanmei: [739.99, "sine", 0.14, 0.18, 15],
    aventurine: [783.99, "triangle", 0.18, 0.14, 40],
    sparkle: [830.61, "sine", 0.12, 0.16, -35],
    pela: [880.00, "triangle", 0.16, 0.13, -50],
    danhengil: [932.33, "sawtooth", 0.28, 0.17, 55],
    lingsha: [987.77, "triangle", 0.18, 0.15, 65],
    argenti: [1046.50, "sawtooth", 0.24, 0.17, -45],
    hyacine: [1108.73, "sine", 0.14, 0.16, 30],
    evanescia: [1174.66, "sawtooth", 0.18, 0.15, 40],
    mortenaxblade: [1244.51, "sawtooth", 0.24, 0.17, -35],
    danhengpt: [1318.51, "triangle", 0.16, 0.16, 25],
    ashveil: [1396.91, "square", 0.20, 0.15, 50],
    gilgamesh: [1479.98, "sawtooth", 0.22, 0.17, -30],
    seele: [1567.98, "triangle", 0.16, 0.14, 45],
    natasha: [1661.22, "sine", 0.14, 0.11, -20],
    jingliu: [1760.00, "sawtooth", 0.20, 0.16, -55],
    himeko: [1864.66, "triangle", 0.17, 0.15, 35],
    saber: [1975.53, "square", 0.21, 0.18, 55],
    anaxa: [2093.00, "sine", 0.19, 0.16, -45],
    drratio: [2217.46, "triangle", 0.18, 0.15, 25],
    sunday: [2349.32, "sawtooth", 0.20, 0.17, 40],
    acheron: [2489.02, "square", 0.22, 0.18, -35],
    himekonova: [2637.02, "triangle", 0.21, 0.17, 55],
    cerydra: [2793.83, "sawtooth", 0.22, 0.18, -40],
    fugue: [2959.96, "square", 0.20, 0.17, 45],
    silverwolf999: [3135.96, "triangle", 0.21, 0.18, -50],
    phainon: [3322.44, "sawtooth", 0.22, 0.18, 60],
    luocha: [3520.00, "sine", 0.20, 0.17, -30],
    yanqing: [3720.00, "triangle", 0.21, 0.18, 40],
    gepard: [3951.07, "square", 0.24, 0.20, -25],
    fuxuan: [4186.01, "sine", 0.22, 0.19, 35],
    silverwolf: [4434.92, "square", 0.22, 0.19, -45],
    robin: [4698.64, "triangle", 0.21, 0.18, 50],
    boothill: [4978.03, "sawtooth", 0.20, 0.18, -50],
    evernight: [5274.04, "sine", 0.21, 0.18, 40],
    hysilens: [5587.65, "triangle", 0.20, 0.18, 55],
    theherta: [5919.91, "square", 0.20, 0.18, -55],
    remembrance_trailblazer: [6271.93, "triangle", 0.20, 0.18, 45],
    castorice: [6644.88, "sine", 0.20, 0.18, 40],
    sparxie: [7040.00, "square", 0.20, 0.18, 50],
    topaz: [7399.00, "square", 0.20, 0.18, -40],
    welt: [7777.00, "sine", 0.22, 0.19, 35],
    archer: [8210.00, "triangle", 0.20, 0.18, -45],
    blackswan: [8520.00, "sine", 0.22, 0.19, 50],
    jingyuan: [8830.00, "triangle", 0.22, 0.19, -30],
    bronya: [9130.00, "sine", 0.21, 0.18, 40],
    yunli: [9430.00, "square", 0.20, 0.18, -50],
    cyrene: [9730.00, "sine", 0.22, 0.19, -35]
  };

  // Enemies and unlisted future characters get a generic impact sound.
  var ENEMY_SFX = [92.00, "square", 0.34, 0.12, -30];
  var FALLBACK_SFX = [330.00, "triangle", 0.22, 0.14, 0];

  var ELEMENT_NOISE = {
    Physical: 420,
    Fire: 1100,
    Ice: 2500,
    Lightning: 1800,
    Wind: 1000,
    Quantum: 700,
    Imaginary: 3000,
    Break: 1500
  };

  var context = null;
  var noiseBuffer = null;
  var lastPlayedAt = {};

  function getContext() {
    if (!root) {
      return null;
    }
    var Ctor = root.AudioContext || root.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!context) {
      try {
        context = new Ctor();
      } catch (error) {
        return null;
      }
    }
    if (context.state === "suspended" && typeof context.resume === "function") {
      try {
        context.resume();
      } catch (error) {
        // Ignore autoplay restrictions; the next user gesture will unlock it.
      }
    }
    return context;
  }

  function unlock() {
    getContext();
  }

  function getNoiseBuffer(audioContext) {
    if (noiseBuffer && noiseBuffer.sampleRate === audioContext.sampleRate) {
      return noiseBuffer;
    }
    var length = Math.max(1, Math.floor(audioContext.sampleRate * 0.3));
    noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  }

  function fallbackProfile(characterId) {
    if (!characterId) {
      return FALLBACK_SFX;
    }
    var hash = 0;
    for (var i = 0; i < characterId.length; i++) {
      hash = ((hash * 31) + characterId.charCodeAt(i)) % 4096;
    }
    var frequency = 220 + (hash % 900);
    return [frequency, "square", 0.20, 0.14, (hash % 80) - 40];
  }

  function playProfile(profile, options) {
    var audioContext = getContext();
    if (!audioContext || !profile) {
      return;
    }
    var now = audioContext.currentTime;
    var frequency = profile[0];
    var wave = profile[1];
    var noiseMix = profile[2];
    var duration = profile[3];
    var slide = profile[4] || 0;
    var volume = options && options.volume !== undefined ? options.volume : 0.18;
    var master = audioContext.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.005);
    master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    master.connect(audioContext.destination);

    var oscillator = audioContext.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(35, frequency + slide), now + duration);
    var oscillatorGain = audioContext.createGain();
    oscillatorGain.gain.setValueAtTime(0.85, now);
    oscillatorGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(oscillatorGain);
    oscillatorGain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);

    if (noiseMix > 0) {
      var noise = audioContext.createBufferSource();
      noise.buffer = getNoiseBuffer(audioContext);
      var noiseGain = audioContext.createGain();
      noiseGain.gain.setValueAtTime(noiseMix, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(duration, 0.14));
      var filter = audioContext.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = ELEMENT_NOISE[options && options.element] || 1400;
      filter.Q.value = 0.8;
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(master);
      noise.start(now);
      noise.stop(now + Math.min(duration, 0.16));
    }
  }

  function playCharacterHit(characterId, options) {
    var sourceSide = options && options.sourceSide;
    if (sourceSide === "enemy") {
      playProfile(ENEMY_SFX, options);
      return;
    }
    playProfile(CHARACTER_SFX[characterId] || fallbackProfile(characterId), options);
  }

  function playDamageEvent(event) {
    if (!event) {
      return;
    }
    var now = (root && root.performance && root.performance.now) ? root.performance.now() : Date.now();
    var sourceKey = (event.sourceCharacterId || "unknown") + "|" + (event.sourceSide || "");
    if (lastPlayedAt[sourceKey] && now - lastPlayedAt[sourceKey] < 55) {
      return;
    }
    lastPlayedAt[sourceKey] = now;

    var volume = 0.17;
    if (event.kind === "dot") {
      volume = 0.075;
    } else if (event.kind === "break" || event.kind === "superbreak") {
      volume = 0.12;
    } else if (event.sourceSide === "enemy") {
      volume = 0.11;
    }
    playCharacterHit(event.sourceCharacterId, {
      element: event.element,
      sourceSide: event.sourceSide,
      volume: volume,
      kind: event.kind
    });
  }

  function reset() {
    lastPlayedAt = {};
  }

  var api = {
    profiles: CHARACTER_SFX,
    playCharacterHit: playCharacterHit,
    playDamageEvent: playDamageEvent,
    unlock: unlock,
    reset: reset
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (!root || typeof root.addEventListener !== "function") {
    return;
  }
  root.CWSfx = api;
  root.addEventListener("pointerdown", unlock, { once: true });
  root.addEventListener("keydown", unlock, { once: true });
})(typeof window !== "undefined" ? window : null);
