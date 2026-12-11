(() => {
'use strict';

/* =========================================================
   1. Web Audio API 音效引擎（雪球句子工坊專屬）
   ========================================================= */
class SnowballAudio {
  constructor() {
    this.ctx = null;
    this.sealVoice = null;
    this.isMuted = false;
    this.isPlayingBgm = false;
    this.bgmTimer = null;
    this.step = 0;
    this.musicEnabled = true;

    // C 大調溫暖旋律線 (32 步無縫循環)
    this.melody = [
      523.25, 0, 659.25, 0, 783.99, 659.25, 523.25, 0,
      587.33, 0, 698.46, 0, 880.00, 0,      659.25, 0,
      698.46, 0, 880.00, 783.99, 659.25, 0, 523.25, 0,
      587.33, 659.25, 587.33, 493.88, 523.25, 0, 0, 0
    ];

    // Q彈撥弦低音伴奏線
    this.bass = [
      130.81, 0, 0, 0, 196.00, 0, 0, 0,
      110.00, 0, 0, 0, 164.81, 0, 0, 0,
      174.61, 0, 0, 0, 130.81, 0, 0, 0,
      196.00, 0, 0, 0, 130.81, 0, 0, 0
    ];
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  startBGM(getBpm) {
    if (!this.musicEnabled) return;
    this.init();
    if (!this.ctx || this.isPlayingBgm) return;
    this.isPlayingBgm = true;

    const tick = () => {
      if (!this.isPlayingBgm) return;
      if (!document.hidden && this.ctx.state === 'running') {
        const now = this.ctx.currentTime;
        const mFreq = this.melody[this.step];
        const bFreq = this.bass[this.step];

        if (mFreq > 0) {
          this._playNote(mFreq, now, 0.26, 'triangle', 0.055);
          this._playNote(mFreq * 2, now, 0.11, 'sine', 0.014);
        }
        if (bFreq > 0) {
          this._playNote(bFreq, now, 0.34, 'sine', 0.072);
        }
        this.step = (this.step + 1) % this.melody.length;
      }
      this.bgmTimer = window.setTimeout(tick, 30_000 / getBpm());
    };

    tick();
  }

  stopBGM() {
    this.isPlayingBgm = false;
    window.clearTimeout(this.bgmTimer);
    this.bgmTimer = null;
    this.step = 0;
  }

  // 選取語塊加入句子：輕快上升「啵」聲
  playSelect() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    this._playGlide(430, 660, this.ctx.currentTime, 0.065, 0.085);
  }

  // 放回語塊或清空：輕柔下降「啵」聲
  playReturn() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    this._playGlide(560, 380, this.ctx.currentTime, 0.065, 0.075);
  }

  playSeal() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    this.stopSeal();
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const voice = ctx.createOscillator();
    voice.type = 'triangle';
    voice.frequency.setValueAtTime(190, now);
    voice.frequency.exponentialRampToValueAtTime(300, now + 0.18);
    voice.frequency.exponentialRampToValueAtTime(175, now + 0.55);

    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 18;
    const depth = ctx.createGain();
    depth.gain.value = 12;
    vibrato.connect(depth);
    depth.connect(voice.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(550, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 0.2);
    filter.frequency.exponentialRampToValueAtTime(400, now + 0.55);

    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0.001, now);
    volume.gain.linearRampToValueAtTime(0.35, now + 0.12);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    voice.connect(filter);
    filter.connect(volume);
    volume.connect(ctx.destination);

    this.sealVoice = volume;
    voice.onended = () => {
      voice.disconnect();
      vibrato.disconnect();
      depth.disconnect();
      filter.disconnect();
      if (this.sealVoice === volume) this.stopSeal();
    };
    voice.start(now);
    vibrato.start(now);
    voice.stop(now + 0.65);
    vibrato.stop(now + 0.65);
  }

  stopSeal() {
    this.sealVoice?.disconnect();
    this.sealVoice = null;
  }

  // 答對音效：雪球滾動上升 + 清脆分解和弦叮咚
  playCorrect() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.07;
      const dur = idx === 3 ? 0.45 : 0.22;
      this._playNote(freq, t, dur, 'triangle', 0.15);
      this._playNote(freq * 1.5, t, dur * 0.65, 'sine', 0.04);
    });
  }

  // 答錯音效：圓潤不刺耳的柔和「咚咚」滑音
  playWrong() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    this._playGlide(349.23, 329.63, now, 0.15, 0.13);
    this._playGlide(293.66, 261.63, now + 0.16, 0.25, 0.14);
  }

  // 完成整回練習：慶祝小號／木琴琶音
  playVictory() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
    const times = [0, 0.09, 0.18, 0.27, 0.40, 0.50];
    fanfare.forEach((freq, idx) => {
      const dur = idx === 5 ? 0.55 : 0.2;
      this._playNote(freq, now + times[idx], dur, 'triangle', 0.15);
    });
  }

  _playNote(freq, startTime, duration, type, peakGain) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  _playGlide(startFreq, endFreq, startTime, duration, peakGain) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

const gameAudio = new SnowballAudio();

/* =========================================================
   2. 視覺慶祝與角色動態輔助函式
   ========================================================= */
let sealMotionTimer;

function triggerSealMotion(className) {
  const seal = ui.sealScene.querySelector('.seal');
  window.clearTimeout(sealMotionTimer);
  seal.classList.remove('celebrate', 'wobble', 'comfy', 'attentive');
  void seal.offsetWidth; // 重新觸發 CSS animation
  seal.classList.add(className);
  if (className === 'comfy') {
    sealMotionTimer = window.setTimeout(() => seal.classList.remove('comfy'), 1050);
  }
}

function spawnSparkles(targetElement, count = 14) {
  if (!targetElement || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = targetElement.getBoundingClientRect();
  const glyphs = ['✦', '★', '❄', '✨'];
  const colors = ['#ff5625', '#ffd35c', '#5f90ff', '#2d7455'];

  for (let i = 0; i < count; i++) {
    const particle = document.createElement('span');
    particle.className = 'sparkle-particle';
    particle.setAttribute('aria-hidden', 'true');
    particle.textContent = glyphs[i % glyphs.length];
    particle.style.color = colors[i % colors.length];
    particle.style.fontSize = `${14 + Math.random() * 12}px`;

    const startX = rect.left + rect.width * (0.15 + Math.random() * 0.7);
    const startY = rect.top + rect.height * (0.2 + Math.random() * 0.6);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const dist = 48 + Math.random() * 75;

    particle.style.left = `${startX}px`;
    particle.style.top = `${startY}px`;
    particle.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    particle.style.setProperty('--ty', `${Math.sin(angle) * dist - 18}px`);
    particle.style.setProperty('--dur', `${0.55 + Math.random() * 0.35}s`);

    document.body.append(particle);
    particle.addEventListener('animationend', () => particle.remove(), {once: true});
  }
}

/* =========================================================
   3. MediaPipe 手勢追蹤模組
   ========================================================= */
const MEDIAPIPE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

async function loadHandDetector() {
  const {FilesetResolver, HandLandmarker} = await import(MEDIAPIPE + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(MEDIAPIPE + '/wasm');
  return HandLandmarker.createFromOptions(files, {
    baseOptions: {modelAssetPath: HAND_MODEL},
    runningMode: 'VIDEO',
    numHands: 2
  });
}

function normalizedObservation(landmarks, handedness, videoWidth, videoHeight) {
  const [wrist, thumb, index, palm] = [0, 4, 8, 9].map(i => landmarks[i]);
  const distance = (a, b) => Math.hypot((a.x - b.x) * videoWidth, (a.y - b.y) * videoHeight);
  const palmSize = distance(wrist, palm);
  return {wrist, thumb, index, handedness, ratio: palmSize ? distance(thumb, index) / palmSize : Infinity};
}

function smooth(previous, point) {
  if (!previous) return point;
  return {x: previous.x * .3 + point.x * .7, y: previous.y * .3 + point.y * .7};
}

function matchCost(track, observation) {
  const distance = Math.hypot(track.wrist.x - observation.wrist.x, track.wrist.y - observation.wrist.y);
  if (distance > .35) return Infinity;
  const differentSide = track.handedness && observation.handedness && track.handedness !== observation.handedness;
  return distance + (differentSide ? .13 : 0);
}

function createPinchState({
  closeRatio = .13, releaseRatio = .20, closeFrames = 3, releaseMs = 75, lossMs = 130
} = {}) {
  const tracks = new Map();
  let nextId = 1;

  function update(result, videoWidth, videoHeight, now) {
    const labels = result.handedness ?? result.handednesses ?? [];
    const observations = result.landmarks.slice(0, 2).map((landmarks, i) =>
      normalizedObservation(landmarks, labels[i]?.[0]?.categoryName, videoWidth, videoHeight));
    const events = [];
    for (const track of tracks.values()) {
      if (now - track.seen <= lossMs) continue;
      tracks.delete(track.id);
      if (track.pinched) events.push({type: 'pinchend', track, reason: 'tracking-lost'});
    }

    const available = [...tracks.values()];
    let assignment = [], bestCost = Infinity;
    function assign(i, used, matches, cost) {
      if (i === observations.length) {
        if (cost < bestCost) { assignment = matches; bestCost = cost; }
        return;
      }
      assign(i + 1, used, [...matches, null], cost + .35);
      for (const track of available) {
        if (used.includes(track)) continue;
        const score = matchCost(track, observations[i]);
        if (Number.isFinite(score)) assign(i + 1, [...used, track], [...matches, track], cost + score);
      }
    }
    assign(0, [], [], 0);

    const hands = observations.map((observation, i) => {
      const track = assignment[i] ?? {id: nextId++, close: 0, pinched: false, ready: false, release: null};
      const previousIndex = track.index;
      const previousThumb = track.thumb;
      tracks.set(track.id, track);
      track.wrist = observation.wrist;
      track.handedness = observation.handedness ?? track.handedness;
      track.index = smooth(track.index, observation.index);
      track.thumb = smooth(track.thumb, observation.thumb);
      track.seen = now;
      const {ratio} = observation;
      track.pinchRatio = ratio;
      if (ratio >= releaseRatio) track.ready = true;
      if (track.pinched) {
        if (ratio < releaseRatio) track.release = null;
        else {
          if (track.release === null) {
            track.release = now;
            track.releasePoint = {
              x: (previousIndex.x + previousThumb.x) / 2,
              y: (previousIndex.y + previousThumb.y) / 2
            };
          }
          if (now - track.release >= releaseMs) {
            track.pinched = false;
            track.close = 0;
            track.release = null;
            events.push({type: 'pinchend', track, reason: 'release'});
          }
        }
      } else {
        track.close = ratio <= closeRatio ? track.close + 1 : 0;
        if (track.ready && track.close >= closeFrames) {
          track.pinched = true;
          track.releasePoint = null;
          events.push({type: 'pinchstart', track});
        }
      }
      return track;
    });
    return {hands, events};
  }

  function reset() {
    const events = [...tracks.values()]
      .filter(track => track.pinched)
      .map(track => ({type: 'pinchend', track, reason: 'stop'}));
    tracks.clear();
    return events;
  }

  return {update, reset};
}

class HandTracker extends EventTarget {
  constructor({video, canvas, mirror = true, fit = 'contain', draw = true, stateOptions, detectorFactory = loadHandDetector}) {
    super();
    if (!video || !canvas) throw new TypeError('HandTracker requires a video and an overlay canvas.');
    if (fit !== 'contain' && fit !== 'cover') throw new RangeError('fit must be contain or cover.');
    this.video = video;
    this.canvas = canvas;
    this.mirror = mirror;
    this.fit = fit;
    this.draw = draw;
    this.detectorFactory = detectorFactory;
    this.context = draw ? canvas.getContext('2d') : null;
    this.state = createPinchState(stateOptions);
    this.version = 0;
    this.video.autoplay = true;
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.style.objectFit = fit;
    this.video.style.objectPosition = 'center';
    if (mirror) this.video.style.transform = 'scaleX(-1)';
  }

  start() {
    if (this.running) return Promise.resolve();
    if (this.starting) return this.starting;
    const version = ++this.version;
    this.starting = this.open(version).finally(() => {
      if (this.version === version) this.starting = null;
    });
    return this.starting;
  }

  async open(version) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera access requires HTTPS or localhost.');
    }
    let stream, detector;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: 'user', width: {ideal: 640}}});
      if (this.version !== version) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => {
        if (this.version === version) this.stop();
      }, {once: true});
      this.video.srcObject = stream;
      await this.video.play();
      if (this.version !== version) return;
      detector = await this.detectorFactory();
      if (this.version !== version) { detector.close(); return; }
      this.detector = detector;
      this.running = true;
      this.lastVideoTime = -1;
      this.lastHandAt = performance.now();
      this.nextIdleDetectionAt = 0;
      this.dispatchEvent(new Event('start'));
      if (this.running) this.schedule();
    } catch (error) {
      if (this.version !== version) return;
      this.stop();
      throw error;
    }
  }

  stop() {
    const hadSession = Boolean(this.starting || this.running || this.stream);
    ++this.version;
    this.starting = null;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    const endEvents = this.state.reset();
    const details = endEvents.map(({track, reason}) => ({hand:this.handDetails(track), reason}));
    this.detector?.close();
    this.detector = null;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.context?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const detail of details) this.dispatchEvent(new CustomEvent('pinchend', {detail}));
    if (hadSession) this.dispatchEvent(new Event('stop'));
  }

  schedule() {
    this.frameId = requestAnimationFrame(now => {
      if (!this.running) return;
      try {
        if (now >= this.nextIdleDetectionAt && this.video.readyState >= 2
            && this.video.currentTime !== this.lastVideoTime) {
          this.lastVideoTime = this.video.currentTime;
          const {videoWidth, videoHeight} = this.video;
          this.videoSize = {videoWidth, videoHeight};
          const result = this.detector.detectForVideo(this.video, now);
          if (result.landmarks.length) this.lastHandAt = now;
          // Match Fun Market while a hand is visible. Only space out checks after it leaves.
          this.nextIdleDetectionAt = now - this.lastHandAt >= 350 ? now + 120 : 0;
          const {hands, events} = this.state.update(result, videoWidth, videoHeight, now);
          const details = hands.map(hand => this.handDetails(hand));
          this.render(details);
          this.emitPinches(events);
          if (this.running) this.dispatchEvent(new CustomEvent('frame', {detail: {hands: details, timestamp: now}}));
        }
      } catch (error) {
        this.stop();
        this.dispatchEvent(new CustomEvent('error', {detail: error}));
      }
      if (this.running) this.schedule();
    });
  }

  handDetails(hand) {
    const {x, y, width, height} = this.canvas.getBoundingClientRect();
    const {videoWidth, videoHeight} = this.videoSize ?? this.video;
    const scale = (this.fit === 'cover' ? Math.max : Math.min)(width / videoWidth, height / videoHeight);
    const w = videoWidth * scale, h = videoHeight * scale;
    const map = point => {
      const u = this.mirror ? 1 - point.x : point.x;
      const localX = (width - w) / 2 + u * w, localY = (height - h) / 2 + point.y * h;
      return {x: localX, y: localY, clientX: x + localX, clientY: y + localY, u, v: point.y};
    };
    const index = map(hand.index), thumb = map(hand.thumb);
    return {
      id: hand.id, handedness: hand.handedness ?? null, index, thumb,
      pinched: hand.pinched, pointer: index, pinchRatio: hand.pinchRatio,
      opening: hand.release !== null,
      releasePoint: hand.releasePoint ? map(hand.releasePoint) : null
    };
  }

  emitPinches(events) {
    for (const {type, track, reason} of events) {
      this.dispatchEvent(new CustomEvent(type, {detail: {hand: this.handDetails(track), reason}}));
    }
  }

  render(hands) {
    if (!this.context) return;
    const {width, height} = this.canvas.getBoundingClientRect();
    if (width <= 1 || height <= 1) return;
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const ctx = this.context;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    function dot(point, radius, color) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff4ff';
      ctx.stroke();
    }
    for (const hand of hands) {
      dot(hand.index, 6, hand.pinched ? '#ffdf4f' : '#c5a4ff');
      dot(hand.thumb, 4, hand.pinched ? '#fff19c' : '#a875f2');
    }
  }
}

/* =========================================================
   4. 題庫資料
   ========================================================= */
const units = [
  {
    title: '天氣與授與動詞',
    icon: '🌦️',
    rounds: [
      [
        ['It|is|rainy|all day.', '一整天下雨。'],
        ['It’s|not cool|here|in autumn.', '這裡秋天不涼爽。'],
        ['Does|it|snow|in spring|in Taipei?', '台北春天會下雪嗎？'],
        ['We|had|a lot of snow|last winter.', '去年冬天我們這裡下了很多雪。'],
        ['They|didn’t have|any rain|last year.', '他們那裡去年一點雨也沒下。'],
        ['Is there|any snow|here|in July?', '這裡七月有雪嗎？'],
        ['My cousin|sent|me|a jacket|from the USA.', '我表哥從美國寄給我一件夾克。'],
        ['She|showed us|her new gift|the day before yesterday.', '前天她展示她的新禮物給我們看。'],
      ],
      [
        ['It’s|raining|in the afternoon.', '下午正在下雨。'],
        ['There is|snow|in Taiwan|in December.', '台灣十二月有雪。'],
        ['There was|no rain|last week.', '上週沒下雨。'],
        ['What’s|the weather like|in Taipei?', '台北的天氣如何？'],
        ['Are there|typhoons|in Australia?', '澳洲有颱風嗎？'],
        ['It’s|cloudy and windy|in January.', '一月的天氣多雲又有風。'],
        ['It often snows|there|from November to February.', '那裡從十一月到二月常下雪。'],
        ['Does it|rain a lot|in Taiwan|in winter?', '台灣冬天下很多雨嗎？'],
      ],
      [
        ['Ariel sent|me|two boxes of chocolate|last year.', 'Ariel 去年寄了兩盒巧克力給我。'],
        ['The kid lent|gloves|to his friend|last Christmas.', '去年聖誕節，那個孩子把手套借給朋友。'],
        ['Kevin showed|her|his plans|this afternoon.', 'Kevin 今天下午把他的計畫拿給她看。'],
        ['Gary is writing|a postcard|to the girl|now.', 'Gary 正在寫明信片給那個女孩。'],
        ['I wrote|it|to you|ten years ago.', '我十年前寫了它給你。'],
        ['Please make|a cake|for|your mom.', '請做一個蛋糕給你媽媽。'],
        ['Did you|give the new toy|to her?', '你有把新玩具給她嗎？'],
        ['My dad bought|me|a new bike|yesterday.', '我爸昨天買了一輛新腳踏車給我。'],
      ],
    ],
  },
  {
    title: '時間連接詞與所有格',
    icon: '🗓️',
    rounds: [
      [
        ['Mina|woke up her son|after|she made breakfast.', '米娜做完早餐後叫醒了她兒子。'],
        ['I|said good night|to my parents|before|I went to bed.', '我睡覺前向爸媽道晚安。'],
        ['When Dad got home,|Mom|was busy|in the kitchen.', '爸爸到家時，媽媽正在廚房裡忙。'],
        ['After Jenny|read the book,|she|watched TV.', '在 Jenny 讀完這本書後，她去看電視。'],
        ['What did Ivan do|after|he called|his wife?', '伊凡打給妻子後做了什麼？'],
        ['Whose|heavy jacket|is|this?', '這是誰的厚夾克？'],
        ['Hers|is|next to|mine.', '她的小提琴在我的旁邊。'],
        ['Their school|is big,|but|ours|is small.', '他們的學校很大，但我們的很小。'],
      ],
      [
        ['When I made trouble|at school,|Mr. Lin|was very angry.', '當我在學校惹麻煩時，林先生非常生氣。'],
        ['After we told Mike|the story,|he|was sad.', '我們把故事告訴 Mike 後，他很難過。'],
        ['When I go to Taipei,|I always join|some free festivals.', '我去台北時，總會參加一些免費的節慶活動。'],
        ['Gabriel|took a bath|after|he watched a TV show.', 'Gabriel 看完電視節目後去洗澡。'],
        ['I watched TV|after|I finished|my homework.', '我寫完作業後看了電視。'],
        ['You have to|ask the teacher|when|you don’t know anything in class.', '你上課時如果什麼都不懂，就得問老師。'],
        ['My brother|thought of many new ideas|when he was|in the computer science club.', '我哥哥在電腦科學社時想出了很多新點子。'],
        ['He often finishes|the difficult homework|before|he goes home.', '他常在回家前完成那份難做的作業。'],
      ],
      [
        ['I ordered|cookies|when there was|a lot of rain yesterday.', '昨天下大雨時，我訂了餅乾。'],
        ['After Tina drank|a glass of milk,|she went|to bed.', 'Tina 喝了一杯牛奶後就去睡覺了。'],
        ['Whose|are|those robots?', '那些機器人是誰的？'],
        ['Whose books|are|these?', '這些是誰的書？'],
        ['Your favorite subject|is history,|and his|is math.', '你最喜歡的科目是歷史，他最喜歡的是數學。'],
        ['Those dolls|are his,|not|hers.', '那些娃娃是他的，不是她的。'],
        ['Our classmates|are tall,|and theirs|are, too.', '我們的同學很高，他們的同學也很高。'],
        ['Whose|car|is|that?', '那是誰的車？'],
      ],
    ],
  },
  {
    title: '過去進行式與時間',
    icon: '🕒',
    rounds: [
      [
        ['Mark|was doing|the dishes|then.', '馬克那時正在洗碗。'],
        ['We|weren’t feeding|the dog|at that time.', '我們當時沒有在餵狗。'],
        ['Was|Ms. Smith|drying her hair|at 8 last night?', '史密斯女士昨晚八點正在吹頭髮嗎？'],
        ['It’s|a quarter|past|five.', '現在是五點十五分。'],
        ['What|was Anna doing|in the park|then?', '安娜那時正在公園做什麼？'],
        ['Jerry|was exercising|in the park|at six this morning.', 'Jerry 今天早上六點正在公園運動。'],
        ['When Alice|was wiping|the windows,|she saw|a pet dog.', '當 Alice 在擦窗戶的時候，她看到一隻寵物狗。'],
        ['What|was Teresa doing|when Dan|called her|last night?', 'Dan 昨天晚上打電話給 Teresa 的時候，她正在做什麼？'],
      ],
      [
        ['Were we feeding|the dog|at that time?', '我們那時正在餵狗嗎？'],
        ['The engineer|was hanging|the clothes|at 8 yesterday.', '那位工程師昨天八點正在晾衣服。'],
        ['Ms. Smith|wasn’t drying|her hair|at 8 last night.', 'Smith 女士昨晚八點沒有在吹頭髮。'],
        ['I|was mopping|the floor|then.', '我那時正在拖地。'],
        ['Were you catching|fish|in the river|at that time?', '你那時正在河裡抓魚嗎？'],
        ['Was she|listening to|music|in her room?', '她當時正在房間裡聽音樂嗎？'],
        ['Where was|Anna flying|a kite|then?', 'Anna 那時在哪裡放風箏？'],
        ['When Dad left home|yesterday,|John’s brother|was fixing his toy.', '爸爸昨天離開家時，John 的哥哥或弟弟正在修自己的玩具。'],
      ],
      [
        ['It’s|five|to|five.', '現在是四點五十五分。'],
        ['It’s|one|to|twelve.', '現在是十一點五十九分。'],
        ['It’s|half|past|six.', '現在是六點半。'],
        ['She|was sweeping|the floor|then.', '她那時正在掃地。'],
        ['Who was|flying a kite|in the park|then?', '那時是誰正在公園裡放風箏？'],
        ['They weren’t|jogging|in the park|then.', '他們那時沒有在公園慢跑。'],
        ['What was|Anna flying|in the park|then?', 'Anna 那時在公園裡放的是什麼？'],
        ['Leo|was watching|interesting videos|at 10 on Sunday night.', 'Leo 星期日晚上十點正在看有趣的影片。'],
      ],
    ],
  },
  {
    title: '不定詞、動名詞與虛主詞',
    icon: '✏️',
    rounds: [
      [
        ['Kate|wants|to drive|a truck.', '凱特想開卡車。'],
        ['My cousins|enjoy|growing fruit|on the farm.', '我的表親喜歡在農場種水果。'],
        ['The mail carrier|plans|to make|a video.', '郵差打算拍一部影片。'],
        ['Mr. Lee|finished|doing|the dishes.', '李先生洗完碗了。'],
        ['The students|practice|singing|in music class.', '這些學生在音樂課上練習唱歌。'],
        ['It|is important|to practice|English.', '練習英文很重要。'],
        ['Not giving up|is|important|for everyone.', '不放棄對每個人都很重要。'],
        ['It|is never easy|for Jack|to travel with friends.', '對 Jack 來說，和朋友一起旅行從來都不容易。'],
      ],
      [
        ['I|need|to go|to the factory.', '我需要去工廠。'],
        ['Sally|finished|painting|last night.', 'Sally 昨晚畫完了。'],
        ['The little boy|planned|to find his bike|yesterday.', '那個小男孩昨天打算找回他的腳踏車。'],
        ['Mom|keeps|playing|the piano.', '媽媽一直彈鋼琴。'],
        ['The truck driver|hates|working|late.', '那位卡車司機討厭工作到很晚。'],
        ['Tina|likes|to draw|pictures.', 'Tina 喜歡畫畫。'],
        ['Lily|keeps|playing|the guitar.', 'Lily 一直彈吉他。'],
        ['Mina|practices|playing|baseball.', 'Mina 練習打棒球。'],
      ],
      [
        ['Dad needs|to finish|wiping the table|before eight o’clock.', '爸爸得在八點前擦完桌子。'],
        ['My grandfather|started to play tennis|at the age of sixty.', '我祖父六十歲時開始打網球。'],
        ['It is nice|to walk|my dog|on sunny days.', '晴天遛狗很愉快。'],
        ['It|is not difficult|to read|English stories.', '閱讀英文故事並不難。'],
        ['Using the computer|is not difficult|for my grandfather.', '使用電腦對我祖父來說不難。'],
        ['Making snowmen|is|interesting|for those kids.', '那些孩子覺得堆雪人很有趣。'],
        ['Eating too much sugar|is bad|for your health.', '吃太多糖對健康不好。'],
        ['It is difficult|for my son|to sweep|the floor.', '掃地對我兒子來說很難。'],
      ],
    ],
  },
  {
    title: '交通方式與問路',
    icon: '🚌',
    rounds: [
      [
        ['John|goes|to school|by bus|every day.', '約翰每天搭公車去上學。'],
        ['The Wangs|take a plane|to Japan|every summer.', '王先生一家每年夏天都搭飛機去日本。'],
        ['How|did he go|to school|today?', '他今天怎麼去上學？'],
        ['Ashley|took a train|to the forest|yesterday.', 'Ashley 昨天搭乘火車到那座森林。'],
        ['Did Amy|go to|the supermarket|on foot?', '艾咪是走路去超市的嗎？'],
        ['Go straight|for|two|blocks.', '直走兩個街區。'],
        ['How|do we get|to the|night market?', '我們要怎麼到夜市？'],
        ['The supermarket|is|across from|the library.', '超市在圖書館對面。'],
      ],
      [
        ['Ann was late|for the show,|so she|took a taxi there.', 'Ann 要去看表演，但她遲到了，所以搭計程車去。'],
        ['Henry is riding|a scooter|from the library|to the hospital.', 'Henry 正騎機車從圖書館去醫院。'],
        ['Kitty|walks to school|with her cousins|every day.', 'Kitty 每天跟她的表親一起走路上學。'],
        ['How|did they go|to New York|last month?', '他們上個月是怎麼去紐約的？'],
        ['John took|the MRT|to visit the museum|yesterday.', 'John 昨天搭捷運去參觀博物館。'],
        ['My dad|is driving|me|to school.', '我爸正開車送我去學校。'],
        ['Two years ago,|we went to the hill|on foot|every day.', '兩年前，我們每天走路去那座小山。'],
        ['In Taipei,|you can take|the MRT|to many different places.', '在台北，你可以搭捷運到許多不同的地方。'],
      ],
      [
        ['It’s|between|the supermarket|and the bank.', '它在超市和銀行之間。'],
        ['It’s|across from|our school.', '它在我們學校對面。'],
        ['It’s|on the corner of|Park Road|and First Street.', '它在 Park Road 和 First Street 的轉角。'],
        ['It’s|across from|the bookstore.', '它在書店對面。'],
        ['Is the parking lot|across from|the police station?', '停車場在警察局對面嗎？'],
        ['Where|is|the fire station?', '消防局在哪裡？'],
        ['The department store|is|next to|the MRT station.', '百貨公司在捷運站旁邊。'],
        ['Go straight|for three blocks|and you can see|the fire station|on your left.', '直走三個街區，你就會在左手邊看到消防局。'],
      ],
    ],
  },
  {
    title: '未來式與時間、金錢的花費',
    icon: '🪙',
    rounds: [
      [
        ['Ivan|will wear|the new sweater|the day after tomorrow.', '伊凡後天會穿那件新毛衣。'],
        ['It|is not|going to rain|this week.', '這週不會下雨。'],
        ['Will they|go to|work|tomorrow?', '他們明天要去上班嗎？'],
        ['Gigi|paid|three hundred dollars|for two music tickets.', '吉吉花了三百元買兩張音樂表演的票。'],
        ['It costs Jerry|eighty dollars|to have dinner|every day.', '傑瑞每天花八十元吃晚餐。'],
        ['Kelly|will spend|ten thousand dollars|traveling in London.', '凱莉會花一萬元在倫敦旅行。'],
        ['It|took them|a month|to travel in London.', '他們花了一個月在倫敦旅行。'],
        ['We|spent|two years|learning Japanese.', '我們花了兩年的時間學日文。'],
      ],
      [
        ['Kate|will visit|her grandparents|next Friday.', 'Kate 下週五會去探望祖父母。'],
        ['Fast fashion|will hurt|the environment|in the future.', '快時尚將來會傷害環境。'],
        ['I|will not take|the MRT|later.', '我待會兒不會搭捷運。'],
        ['The sisters|are not going to buy|new sweaters|next weekend.', '這對姊妹下週末不打算買新毛衣。'],
        ['Who|is going to make|a birthday cake|for Jack?', '誰打算幫 Jack 做生日蛋糕？'],
        ['There will be|a great basketball game|at the gym|next month.', '下個月體育館會有一場精彩的籃球賽。'],
        ['Bob|is going to study history|at the library|this afternoon.', 'Bob 今天下午打算在圖書館讀歷史。'],
        ['Will you|go to the movies|with us|this evening?', '你今天晚上會和我們一起去看電影嗎？'],
      ],
      [
        ['Lora paid|five thousand dollars|for books|last year.', 'Lora 去年花了五千元買書。'],
        ['Dollie spent|three thousand dollars|helping|the poor.', 'Dollie 花了三千元幫助窮人。'],
        ['How much|does Steven spend|on sweaters|every year?', 'Steven 每年花多少錢買毛衣？'],
        ['Gina spends|an hour|playing the piano|every day.', 'Gina 每天花一小時彈鋼琴。'],
        ['It took Steven|three hours|to design video games|yesterday.', 'Steven 昨天花了三小時設計電玩遊戲。'],
        ['How long|does it take Dora|to go|to school?', 'Dora 上學要花多久？'],
        ['Fiona spent|three years|writing|that book.', 'Fiona 花了三年寫那本書。'],
        ['Cooking lunch|took|my sister|two hours.', '我姊姊或妹妹花了兩小時煮午餐。'],
      ],
    ],
  },
];

const grade3Units = [
  {
    title: "現在完成式",
    icon: "🌅",
    rounds: [
      [
        ["My father|has gone|to Spain|with his friends.", "我爸爸和他的朋友去了西班牙。"],
        ["Gary|has cooked|a nice meal|for his parents.", "Gary 已經為爸媽煮了一頓豐盛的餐點。"],
        ["Grandpa and Grandma|have flown|in an airplane.", "爺爺和奶奶搭過飛機。"],
        ["The sick boy|hasn’t taken|the medicine yet.", "那個生病的男孩還沒吃藥。"],
        ["She|has never told|the truth|to her husband.", "她從未向丈夫說出真相。"],
        ["Have|your cats|ever caught|any mice?", "你的貓曾經抓過老鼠嗎？"],
        ["Has|Mr. Chen|ever met|Judy’s husband?", "陳先生見過 Judy 的丈夫嗎？"],
        ["My cousin|has never become|a pop star.", "我的表親從未成為流行歌手。"],
      ],
      [
        ["I|haven’t watched|the sunrise|in Alishan yet.", "我還沒在阿里山看過日出。"],
        ["Sandra|hasn’t eaten|lunch yet.", "Sandra 還沒吃午餐。"],
        ["No,|I haven’t read|it yet.", "不，我還沒讀過它。"],
        ["Yes,|she has already mopped|the floor.", "是的，她已經拖過地板了。"],
        ["Have you|washed|your car?", "你洗過車了嗎？"],
        ["Has Lisa|ever been|to London?", "Lisa 去過倫敦嗎？"],
        ["The weather|has been cold|in Taipei|for two days.", "台北的天氣已經冷了兩天。"],
        ["How long|have you listened|to the radio?", "你聽廣播聽了多久？"],
      ],
      [
        ["He|has worked|in Japan|for two weeks.", "他在日本工作兩週了。"],
        ["Have you ever|helped take care of|sick babies?", "你曾幫忙照顧生病的嬰兒嗎？"],
        ["He|has already gone|to the USA.", "他已經去美國了。"],
        ["Has Rick|ever cheated|on a test?", "Rick 曾在考試時作弊嗎？"],
        ["Have they ever|had a picnic|by the lake?", "他們曾在湖邊野餐嗎？"],
        ["She|has taught English|since she was twenty-five.", "她從二十五歲開始教英文，一直教到現在。"],
        ["There has been|no rain|since March.", "從三月以來都沒下過雨。"],
        ["Mitchel|has never written|a letter to me|since he moved to the UK.", "Mitchel 自從搬到英國後就沒寫過信給我。"],
      ],
    ],
  },
  {
    title: "情緒形容詞與程度句型",
    icon: "🎬",
    rounds: [
      [
        ["The students|are bored with|the math exercises.", "學生對這些數學練習感到厭煩。"],
        ["The math exercises|are boring|to the students.", "這些數學練習讓學生覺得無聊。"],
        ["The fans|were excited about|the baseball game last night.", "球迷對昨晚的棒球賽感到興奮。"],
        ["The baseball game last night|was exciting|to the fans.", "昨晚的棒球賽令球迷興奮。"],
        ["You|will be surprised|at the number of the kites.", "你會對風箏的數量感到驚訝。"],
        ["Oliver and his wife|are interested in|the latest movie.", "Oliver 和他的妻子對這部最新電影有興趣。"],
        ["My family|was touched|by the love story.", "我的家人被這個愛情故事感動了。"],
        ["Watching the car race|is exciting|to us.", "看賽車讓我們覺得很興奮。"],
      ],
      [
        ["The coffee|is too hot|for me to drink.", "這杯咖啡太燙，我喝不了。"],
        ["The little boy|isn’t tall enough|to pick the apples.", "那個小男孩不夠高，摘不到蘋果。"],
        ["The sweater|is too big|for you to wear.", "這件毛衣太大，你穿不了。"],
        ["The soup|is too hot|for my grandpa to eat.", "這碗湯太燙，我爺爺沒辦法喝。"],
        ["The exercises|are too difficult|for us to do.", "這些練習太難，我們做不來。"],
        ["The river|isn’t clean enough|for people to swim in.", "這條河不夠乾淨，沒辦法在裡面游泳。"],
        ["The box|is so heavy|that I can’t move it.", "箱子重到我搬不動。"],
        ["Melody|walked so slowly|that she couldn’t catch the bus.", "Melody 走得太慢，趕不上公車。"],
      ],
      [
        ["The book|is so boring|that we can’t finish it.", "這本書太無聊，我們讀不完。"],
        ["Jay|got up too late|to go to school on time.", "Jay 起床太晚，沒辦法準時到校。"],
        ["We|were too late|to watch the show.", "我們太晚到，沒看到表演。"],
        ["Judy|is too young|to ride a motorcycle.", "Judy 年紀太小，不能騎機車。"],
        ["We|were so tired|that we couldn’t do anything.", "我們累得什麼都做不了。"],
        ["These math questions|are too hard|for students to understand.", "這些數學題太難，學生看不懂。"],
        ["The wind|is strong enough|to blow down those signs.", "風大到足以吹倒那些招牌。"],
        ["The pizza|isn’t big enough|for me to share with you.", "披薩不夠大，我沒辦法分給你。"],
      ],
    ],
  },
  {
    title: "被動語態",
    icon: "🐕",
    rounds: [
      [
        ["The phone|was answered|by Laura.", "電話是 Laura 接的。"],
        ["The car key|wasn’t found|by Eric|this morning.", "Eric 今天早上沒有找到車鑰匙。"],
        ["Was the book|written|by Mike?", "這本書是 Mike 寫的嗎？"],
        ["Is the longest kite in the world|made|by Mr. Huang?", "世界上最長的風箏是黃先生做的嗎？"],
        ["Are the windows|cleaned|by Harry|every Friday?", "這些窗戶每週五都由 Harry 清潔嗎？"],
        ["Miss Chen’s voice|can be heard clearly|by the students.", "學生能清楚聽到陳老師的聲音。"],
        ["The letter|should be sent|to me|by you tonight.", "這封信今晚應該由你寄給我。"],
        ["Has the apple|been taken away|by Mia?", "蘋果被 Mia 拿走了嗎？"],
      ],
      [
        ["The book|was just checked out|by Joe.", "這本書剛被 Joe 借走了。"],
        ["The game|wasn’t won|by our school team|yesterday.", "昨天的比賽不是我們校隊贏的。"],
        ["The plants|are taken care of|by the farmer|every day.", "農夫每天都照料這些植物。"],
        ["My car|was driven away|by Dad|two minutes ago.", "我的車兩分鐘前被爸爸開走了。"],
        ["The garbage|is taken out|by my sister|every evening.", "我姊姊每天晚上負責倒垃圾。"],
        ["Two English letters|are written|by Tina|every year.", "Tina 每年都會寫兩封英文信。"],
        ["The sick child|should be sent|to the hospital|right away.", "那個生病的孩子應該立刻被送往醫院。"],
        ["The meeting|will be held|at 5 p.m. today.", "會議將在今天下午五點舉行。"],
      ],
      [
        ["Jack|will be interviewed|by the reporter|three days later.", "Jack 三天後會接受那位記者的訪問。"],
        ["The classroom windows|should not be broken|by anyone.", "任何人都不該打破教室的窗戶。"],
        ["The art museum|is closed|on Mondays.", "美術館每週一休館。"],
        ["The bicycle|was bought|for me|by my grandma.", "這輛腳踏車是我奶奶買給我的。"],
        ["These movies|have been watched|by many people.", "許多人看過這些電影。"],
        ["My motorcycle|was found|by a police officer|at a train station.", "我的機車在一座火車站被警察找到了。"],
        ["These books|can be found|in the library.", "這些書可以在圖書館找到。"],
        ["Japan|will be hit|by a strong typhoon|next week.", "日本下週將受到強烈颱風侵襲。"],
      ],
    ],
  },
  {
    title: "間接問句與疑問詞片語",
    icon: "🗂️",
    rounds: [
      [
        ["I want to know|what you are doing|here.", "我想知道你在這裡做什麼。"],
        ["Ask Jack|why he wasn’t|at home this morning.", "問問 Jack 為什麼他今天早上不在家。"],
        ["Martin asked me|where Gina|got the tickets.", "Martin 問我 Gina 在哪裡拿到票。"],
        ["Can you tell me|why Mary didn’t go|to the party yesterday?", "你能告訴我 Mary 昨天為什麼沒去派對嗎？"],
        ["The students don’t know|what their new classmate|looks like.", "學生不知道新同學長什麼樣子。"],
        ["Tell me|what you have done|to make her cry.", "告訴我你做了什麼讓她哭。"],
        ["Nobody knows|who will upload|the file tomorrow.", "沒有人知道明天誰會上傳檔案。"],
        ["Please tell me|how much|this jacket costs.", "請告訴我這件夾克多少錢。"],
      ],
      [
        ["Jack doesn’t know|when to take|a rest.", "Jack 不知道何時該休息。"],
        ["Steve hasn’t decided|where to eat|dinner.", "Steve 還沒決定晚餐要去哪裡吃。"],
        ["Can you tell me|how to do well|on the test?", "你能告訴我怎麼在考試中拿到好成績嗎？"],
        ["Tell me|how to learn English|quickly.", "告訴我如何快速學英文。"],
        ["She doesn’t know|what to do|now.", "她不知道現在該做什麼。"],
        ["I have no idea|how much to pay|for the dinner.", "我不知道這頓晚餐要付多少錢。"],
        ["Do you know|how to get|to the bus stop?", "你知道怎麼去公車站嗎？"],
        ["That girl doesn’t know|who to ask|for help.", "那個女孩不知道該找誰幫忙。"],
      ],
      [
        ["Do you know|whether Jennifer has been|to Singapore or not?", "你知道 Jennifer 去過新加坡嗎？"],
        ["Lisa wants to know|if you went out|with your family last night.", "Lisa 想知道你昨晚有沒有跟家人出門。"],
        ["I’m not sure|if Kenny will arrive|on time.", "我不確定 Kenny 會不會準時到。"],
        ["I don’t know|whether I should watch|that popular TV show.", "我不知道該不該看那個受歡迎的電視節目。"],
        ["Mr. Wang doesn’t remember|whether he will have|a meeting this afternoon.", "王先生不記得今天下午是否有會議。"],
        ["I don’t know|whether Rex will come|to school tomorrow.", "我不知道 Rex 明天會不會來學校。"],
        ["Jack hasn’t decided|if he will buy|a new house.", "Jack 還沒決定是否要買新房子。"],
        ["They want to know|if the typhoon|will hit Japan.", "他們想知道颱風會不會侵襲日本。"],
      ],
    ],
  },
  {
    title: "介系詞片語與主格關係子句",
    icon: "👓",
    rounds: [
      [
        ["The old man|with sunglasses|is Kelly’s uncle.", "那位戴太陽眼鏡的老人是 Kelly 的叔叔。"],
        ["Young boys|like the programs|about sports.", "小男孩喜歡運動類的節目。"],
        ["The beautiful girl|in a pink shirt|is Jane.", "那位穿粉紅襯衫的漂亮女孩是 Jane。"],
        ["Ben|is the student|with a big schoolbag.", "Ben 就是那位背著大書包的學生。"],
        ["The dog|under the tree|is eating lunch.", "樹下那隻狗正在吃午餐。"],
        ["The boy|in the classroom|looks tired.", "教室裡那個男孩看起來很累。"],
        ["The trees|along the river|were planted|ten years ago.", "河岸邊的樹是十年前種的。"],
        ["The dog|with short legs|is Emma’s.", "那隻腿短的狗是 Emma 的。"],
      ],
      [
        ["The car|in front of the big house|is new.", "大房子前面的那輛車是新的。"],
        ["The dictionary|on the desk|is Karen’s.", "書桌上的字典是 Karen 的。"],
        ["Who is the man|with gray hair|and big ears?", "那位灰髮、大耳朵的男子是誰？"],
        ["Did you see|the man|with long black hair?", "你有看到那位留著黑色長髮的男子嗎？"],
        ["The woman|with a ring|speaks English very well.", "那位戴戒指的女士英文說得很好。"],
        ["Do you remember|the girl|who stood next to you|in the picture?", "你記得照片裡站在你旁邊的女孩嗎？"],
        ["No one lived|in the building|which was painted in blue.", "沒有人住在那棟漆成藍色的建築裡。"],
        ["I met|a taxi driver|who can speak English|very well.", "我遇到一位英文說得很好的計程車司機。"],
      ],
      [
        ["Do you know|the bakery|which is open only|from Monday to Friday?", "你知道那家只在週一到週五營業的麵包店嗎？"],
        ["I’d like to have|an apple pie|which is made|by my mother.", "我想吃媽媽做的蘋果派。"],
        ["Can you pick up|the book|which is under the sofa?", "你能撿起沙發下的那本書嗎？"],
        ["Betty likes|the boy|who is playing tennis.", "Betty 喜歡那個正在打網球的男孩。"],
        ["The photos|which were taken during the trip|are funny.", "旅途中拍的那些照片很有趣。"],
        ["The car|which is parked|in front of your house|is Tony’s.", "停在你家前面的車是 Tony 的。"],
        ["The girl|who sat next to me at the theater|is a singer.", "在戲院坐我旁邊的女孩是一名歌手。"],
        ["Joanne is watching|a movie|which is about family and friendship.", "Joanne 正在看一部關於家庭和友誼的電影。"],
      ],
    ],
  },
  {
    title: "受格關係子句與關係代名詞",
    icon: "🧩",
    rounds: [
      [
        ["The boy|who is crying|can’t find|his family.", "那個正在哭的男孩找不到家人。"],
        ["The student|who they are talking to|studied very hard|last year.", "他們正在交談的那位學生去年很用功。"],
        ["Julie is|the politest girl|that I have ever seen.", "Julie 是我見過最有禮貌的女孩。"],
        ["The movie|which we watched yesterday|is very boring.", "我們昨天看的電影很無聊。"],
        ["The writer|who wrote Harry Potter|is coming to Taiwan|next month.", "寫《哈利波特》的作家下個月會來台灣。"],
        ["The song|which you are singing now|is very popular|in England.", "你現在唱的歌在英格蘭很受歡迎。"],
        ["Ivy lives|in the house|that has a green door.", "Ivy 住在那棟有綠門的房子裡。"],
        ["The house|which Ivy lives in|is very old.", "Ivy 住的那棟房子很老舊。"],
      ],
      [
        ["He had dinner|with the girl|who we often talk about.", "他和我們常提到的那個女孩一起吃了晚餐。"],
        ["I didn’t see|the cat|which Chris has kept|for many years.", "我沒看到 Chris 養了很多年的那隻貓。"],
        ["Daniel asked Kelly|some questions|that she couldn’t answer.", "Daniel 問了 Kelly 一些她答不出來的問題。"],
        ["Ashley is walking|the dog|that her husband just fed|ten minutes ago.", "Ashley 正在遛她先生十分鐘前才餵過的狗。"],
        ["I want to eat|the cake|which Dad bought|from the bakery.", "我想吃爸爸從麵包店買的那塊蛋糕。"],
        ["I don’t like|the man|you chatted with|in front of the bank.", "我不喜歡你在銀行門口聊天的那個男子。"],
        ["All of my classmates like|the teacher|we met at the school gate.", "我所有的同學都喜歡我們在校門口遇到的那位老師。"],
        ["You can wear|the gloves|I bought last weekend.", "你可以戴我上週末買的那副手套。"],
      ],
      [
        ["Do you see|the milk|I bought yesterday?", "你有看到我昨天買的牛奶嗎？"],
        ["Henry forgot|the cute girl|he met at the birthday party.", "Henry 忘了他在生日派對上遇見的那個可愛女孩。"],
        ["Justine is|the girl|Nick talked about last night.", "Justine 就是 Nick 昨晚提到的那個女孩。"],
        ["Tom is looking for|a watch|he has wanted to buy|since he was little.", "Tom 在找一隻他從小就想買的手錶。"],
        ["Do you remember|the man|we met|when we went on a picnic?", "你還記得我們去野餐時遇到的那個男子嗎？"],
        ["The man|I just talked with|is from Tainan.", "剛才和我說話的男子來自台南。"],
        ["These postcards|Eric collected|are very special.", "Eric 收集的這些明信片很特別。"],
        ["The star|you saw on TV last night|lives near here.", "你昨晚在電視上看到的那位明星住在這附近。"],
      ],
    ],
  },
];

/* =========================================================
   5. 截圖功能
   ========================================================= */
const svgNamespace = 'http://www.w3.org/2000/svg';

function snapshotMedia(original, copy) {
  if (original.closest('[hidden]') || window.getComputedStyle(original).visibility === 'hidden') return;
  const canvas = original.tagName === 'VIDEO' ? document.createElement('canvas') : original;
  if (original.tagName === 'VIDEO') {
    if (original.readyState < 2) return;
    canvas.width = original.videoWidth;
    canvas.height = original.videoHeight;
    canvas.getContext('2d').drawImage(original, 0, 0);
  }
  if (!canvas.width || !canvas.height) return;
  const image = document.createElement('img');
  image.src = canvas.toDataURL('image/png');
  image.style.cssText = original.style.cssText;
  Object.assign(image.style, {position: 'absolute', inset: '0', width: '100%', height: '100%'});
  copy.replaceWith(image);
}

function copyScreenshotStyles(original, copy) {
  const pseudoRules = [];
  const originals = [original, ...original.querySelectorAll('*')];
  const copies = [copy, ...copy.querySelectorAll('*')];
  const declarations = style => Array.from(style, property =>
    `${property}:${style.getPropertyValue(property)};`).join('');

  originals.forEach((element, index) => {
    const target = copies[index];
    target.setAttribute('style', declarations(window.getComputedStyle(element)));
    for (const pseudo of ['::before', '::after']) {
      const style = window.getComputedStyle(element, pseudo);
      if (style.content === 'none' || style.content === 'normal') continue;
      target.setAttribute('data-snapshot-style', index);
      pseudoRules.push(`[data-snapshot-style="${index}"]${pseudo}{${declarations(style)}}`);
    }
  });
  return pseudoRules.join('\n');
}

function captureImage() {
  const {clientWidth: width, clientHeight: height} = document.documentElement;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const body = document.body.cloneNode(true);
  let stylesheetRules;
  try {
    stylesheetRules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules])
      .map(rule => rule.cssText).join('\n');
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
    stylesheetRules = copyScreenshotStyles(document.body, body);
  }
  const originals = document.body.querySelectorAll('video, canvas');
  body.querySelectorAll('video, canvas').forEach((copy, index) => snapshotMedia(originals[index], copy));
  body.querySelector('#screenshot-status').remove();
  body.querySelectorAll('script, .sparkle-particle').forEach(element => element.remove());
  body.style.width = `${width}px`;
  body.style.minHeight = `${height}px`;
  body.style.transform = `translate(${-window.scrollX}px, ${-window.scrollY}px)`;
  Object.assign(body.querySelector('#hand-layer').style, {
    position: 'absolute',
    inset: `${window.scrollY}px auto auto ${window.scrollX}px`,
    width: `${width}px`,
    height: `${height}px`,
  });

  const css = document.createElement('style');
  css.textContent = stylesheetRules
    // The SVG renders a fresh copy, so its entrance animations start at opacity zero.
    + '\nbody { margin: 0; }'
    + '\n*, *::before, *::after { animation: none !important; transition: none !important; }';
  body.prepend(css);

  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  const viewport = document.createElementNS(svgNamespace, 'foreignObject');
  viewport.setAttribute('width', '100%');
  viewport.setAttribute('height', '100%');
  viewport.append(body);
  svg.append(viewport);
  const svgText = new XMLSerializer().serializeToString(svg);

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed.')), 'image/png');
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error('Game screenshot failed to render.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  });
}

function setupScreenshots(status) {
  let saving = false;
  let statusTimer;
  document.addEventListener('keydown', async event => {
    if (event.code !== 'KeyC' && event.key.toLowerCase() !== 'c') return;
    if (event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey
        || event.altKey || event.target.matches('input, textarea, select')
        || event.target.isContentEditable || saving) return;

    event.preventDefault();
    saving = true;
    try {
      const blob = await captureImage();
      const now = new Date();
      const time = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(),
        now.getMinutes(), now.getSeconds()].map(value => String(value).padStart(2, '0'));
      const name = `雪球句子工坊-${time.slice(0, 3).join('')}-${time.slice(3).join('')}-${now.getMilliseconds()}.png`;
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      status.textContent = '已送出 PNG 截圖下載';
    } catch {
      status.textContent = '截圖失敗，請再按一次 C。';
    } finally {
      saving = false;
      window.clearTimeout(statusTimer);
      statusTimer = window.setTimeout(() => { status.textContent = ''; }, 3_200);
    }
  });
}

/* =========================================================
   6. 遊戲主程式邏輯與互動綁定
   ========================================================= */
const get = id => document.getElementById(id);
const ui = Object.fromEntries([
  'home-screen', 'home-stage', 'mode-screen', 'mode-title', 'setup-title', 'start-menu', 'mode-back', 'setup-back',
  'board', 'hero', 'hero-visuals', 'seal-scene', 'round-progress', 'question-position', 'round-stars',
  'book', 'book-options', 'unit', 'unit-options', 'translate', 'translation',
  'round', 'practice-rounds', 'summary', 'summary-title', 'summary-line', 'next-practice', 'restart', 'answer', 'bank',
  'check', 'feedback', 'camera-button', 'camera-label', 'answer-title', 'back-home',
  'camera-preview', 'camera-status', 'preview-toggle', 'video', 'overlay', 'hand-layer',
  'music-toggle', 'effects-toggle', 'round-setup', 'round-intro', 'untimed-toggle', 'begin-round',
  'practice-mode', 'challenge-mode', 'summary-stats', 'summary-score', 'summary-time', 'seal-pet',
  'difficulty-picker', 'easy-mode', 'hard-mode', 'difficulty-note',
].map(id => [id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), get(id)]));

const books = [
  {title: '二年級上冊', units},
  {title: '三年級上冊', units: grade3Units},
];
let bookIndex = 0;
let unitIndex = 0;
let roundIndex = 0;
let questionIndex = 0;
let tokens = [];
let answerMarks = null;
let bankOrder = [];
let chosen = [];
let solved = false;
let answered = false;
let questions = [];
let correctCount = 0;
let startedAt;
let completedAt;
let advanceTimer;
let showChinese = false;
let animatedTokenId = null;
let answerShake;
let mode = 'practice';
let difficulty = 'easy';
// These sentence-initial words retain capitals even when they appear mid-sentence.
const inherentCapitals = new Set([
  'I', 'Ann', 'Ariel', 'Ashley', 'Bob', 'Dad', 'Dollie', 'Fiona', 'Gabriel', 'Gary', 'Gigi',
  'Gina', 'Henry', 'Ivan', 'Jerry', 'John', 'Kate', 'Kelly', 'Kevin', 'Kitty', 'Leo', 'Lily',
  'Lora', 'Mark', 'Mina', 'Mom', 'Mr', 'Ms', 'Sally', 'Tina',
  'Ben', 'Betty', 'Daniel', 'Grandpa', 'Ivy', 'Jack', 'Japan', 'Jay', 'Joanne', 'Judy', 'Julie',
  'Justine', 'Lisa', 'Martin', 'Melody', 'Miss', 'Mitchel', 'Oliver', 'Sandra', 'Steve', 'Tom',
]);
const untimedByMode = {practice: true, challenge: false};
const isUntimed = () => untimedByMode[mode];
let playing = false;
let deadline = null;
let clockTimer;
const roundDuration = 120_000;
const currentBook = () => books[bookIndex];
const currentUnit = () => currentBook().units[unitIndex];
const currentQuestions = () => currentUnit().rounds[roundIndex];

function musicBpm() {
  const elapsed = deadline === null ? 0 : roundDuration - Math.max(0, deadline - performance.now());
  return 92 + 64 * (elapsed / roundDuration) ** 1.4;
}

function stopRoundClock() {
  if (clockTimer !== undefined) window.clearInterval(clockTimer);
  clockTimer = undefined;
  deadline = null;
}

function tickClock() {
  if (playing && deadline !== null && performance.now() >= deadline) finishRound(true);
}

function cancelAdvance() {
  window.clearTimeout(advanceTimer);
  advanceTimer = undefined;
}

function showScreen(screen) {
  document.body.dataset.screen = screen;
  const sceneHost = screen === 'home' ? ui.homeStage : ui.heroVisuals;
  if (ui.sealScene.parentElement !== sceneHost) sceneHost.prepend(ui.sealScene);
  ui.homeScreen.hidden = screen !== 'home';
  ui.modeScreen.hidden = screen !== 'mode';
  ui.roundSetup.hidden = screen !== 'setup';
  ui.board.hidden = screen === 'home' || screen === 'mode';
  ui.hero.hidden = screen !== 'play' && screen !== 'summary';
  ui.backHome.hidden = screen !== 'play' && screen !== 'summary';
  ui.roundProgress.hidden = screen !== 'play';
  updateCameraPreview(screen);
}

function resumeMusic() {
  if (!gameAudio.musicEnabled) return;
  if (['home', 'mode', 'setup'].includes(document.body.dataset.screen) || (playing && completedAt === undefined)) {
    gameAudio.startBGM(musicBpm);
  }
}

function beginRound() {
  if (playing || ui.roundSetup.hidden) return;
  gameAudio.init();
  playing = true;
  showScreen('play');
  questions = mode === 'challenge' ? shuffle(currentQuestions()) : currentQuestions();
  ui.roundStars.replaceChildren(...questions.map((_, index) => {
    const star = document.createElement('li');
    star.textContent = '★';
    star.setAttribute('aria-label', `第 ${index + 1} 題，尚未作答`);
    return star;
  }));
  loadQuestion();
  startedAt = performance.now();
  completedAt = undefined;
  deadline = isUntimed() ? null : startedAt + roundDuration;
  if (!isUntimed()) clockTimer = window.setInterval(tickClock, 100);
  resumeMusic();
  ui.answerTitle.focus();
}

function clearSparkles() {
  document.querySelectorAll('.sparkle-particle').forEach(particle => particle.remove());
}

function shuffle(array) {
  const shuffled = [...array];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function questionLayout(sentence) {
  const chips = sentence.split('|');
  if (mode !== 'challenge' || difficulty !== 'hard') return {chips, marks: null};
  chips[0] = chips[0].replace(/^[A-Za-z]+/, word =>
    inherentCapitals.has(word) ? word : word[0].toLowerCase() + word.slice(1));
  const marks = chips.map((chip, index) =>
    chip.match(index === chips.length - 1 ? /[.!?…]+$/ : /[,;:!?…]+$/)?.[0] ?? '');
  return {chips: chips.map((chip, index) =>
    marks[index] ? chip.slice(0, -marks[index].length) : chip), marks};
}

function loadQuestion() {
  answerShake?.cancel();
  clearSparkles();
  if (questionIndex > 0) ui.roundStars.children[questionIndex - 1].removeAttribute('aria-current');
  ui.roundStars.children[questionIndex].setAttribute('aria-current', 'step');
  ui.questionPosition.textContent = `第 ${questionIndex + 1} / ${questions.length} 題`;
  const [sentence, translation] = questions[questionIndex];
  ({chips: tokens, marks: answerMarks} = questionLayout(sentence));
  const indices = tokens.map((_, index) => index);
  bankOrder = shuffle(indices);
  if (bankOrder.every((id, index) => tokens[id] === tokens[index])) {
    bankOrder.push(bankOrder.shift());
  }
  chosen = [];
  solved = false;
  answered = false;
  animatedTokenId = null;
  ui.round.hidden = false;
  ui.summary.hidden = true;
  ui.translation.textContent = translation;
  ui.translation.hidden = !showChinese;
  message('');
  render();
}

function message(text, tone = '') {
  ui.feedback.textContent = text;
  ui.feedback.dataset.tone = tone;
}

function answerLabel(id, position) {
  return answerMarks && position === 0
    ? tokens[id].replace(/^[a-z]/, letter => letter.toUpperCase())
    : tokens[id];
}

function chip(id, inAnswer, position) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  if (animatedTokenId === id) {
    button.classList.add('pop-in');
  }
  if (inAnswer && solved) {
    button.style.setProperty('--wave-delay', `${position * 55}ms`);
  }
  button.textContent = answerLabel(id, inAnswer ? position : -1);
  button.dataset.token = id;
  button.disabled = answered;
  button.addEventListener('click', event => {
    tickClock();
    if (!playing || answered) return;
    if (inAnswer) {
      chosen.splice(position, 1);
      gameAudio.playReturn();
    } else {
      chosen.push(id);
      gameAudio.playSelect();
    }
    animatedTokenId = id;
    message('');
    render();
    if (event.detail === 0 && !gestureDispatching) {
      const previousArea = inAnswer ? ui.answer : ui.bank;
      (previousArea.querySelector('button:enabled') || ui.check).focus();
    }
  });
  return button;
}

function empty(text, className) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

function answerBlank(position) {
  const blank = empty('', 'answer-blank');
  blank.setAttribute('aria-label', `第 ${position + 1} 格空白`);
  return blank;
}

function answerCells() {
  return answerMarks.map((mark, position) => {
    const cell = empty('', 'answer-cell');
    cell.append(position < chosen.length ? chip(chosen[position], true, position) : answerBlank(position));
    if (mark) cell.append(empty(mark, 'answer-mark'));
    return cell;
  });
}

function emptyAnswerGuide() {
  const guide = empty('', 'placeholder empty-answer-guide');
  guide.setAttribute('aria-hidden', 'true');
  guide.append(...tokens.map((_, position) => answerBlank(position)));
  return guide;
}

function render() {
  stopGrab();
  const available = bankOrder.filter(id => !chosen.includes(id));
  ui.answer.replaceChildren(...(answerMarks ? answerCells()
    : chosen.length ? chosen.map((id, position) => chip(id, true, position))
    : [emptyAnswerGuide()]));
  ui.bank.replaceChildren(...(available.length
    ? available.map(id => chip(id, false, -1))
    : [empty(answered ? '所有語塊已選完。' : '語塊已用完，可以檢查答案。', 'bank-empty')]));

  // 重置動畫狀態以確保每次重繪可乾淨觸發
  ui.answer.classList.remove('finished', 'try-again');
  void ui.answer.offsetWidth;
  ui.answer.classList.toggle('finished', solved);
  ui.answer.classList.toggle('try-again', ui.feedback.dataset.tone === 'wrong');

  ui.check.disabled = mode === 'challenge' && answered;
  ui.check.textContent = mode === 'challenge' ? (answered ? '準備換題…' : '送出答案')
    : answered ? (questionIndex + 1 === questions.length ? '查看結果' : '下一題') : '送出答案';
  if (animatedTokenId !== null && chosen.includes(animatedTokenId)) triggerSealMotion('attentive');
  animatedTokenId = null;
}

function finishRound(timedOut = false) {
  const total = questions.length;
  const completed = questionIndex + Number(answered);
  const finishedAt = completedAt ?? (timedOut ? deadline : performance.now());
  const elapsedSeconds = Math.floor(Math.max(0, finishedAt - startedAt) / 1000);
  playing = false;
  cancelAdvance();
  stopRoundClock();
  stopGrab();
  answerShake?.cancel();
  clearSparkles();
  ui.round.hidden = true;
  ui.summary.hidden = false;
  showScreen('summary');
  gameAudio.stopBGM();
  ui.summaryTitle.focus();
  const hasNextRound = roundIndex + 1 < currentUnit().rounds.length;
  ui.summaryTitle.textContent = timedOut ? '時間到！' : '第 ' + (roundIndex + 1) + ' 回完成！';
  ui.summaryLine.textContent = mode === 'challenge'
    ? (difficulty === 'hard' ? '挑戰・困難' : '挑戰・簡單') + '｜送出 ' + completed + ' / ' + total + ' 題'
    : '完成 ' + completed + ' / ' + total + ' 題。';
  ui.summaryStats.hidden = mode !== 'challenge';
  ui.summaryScore.textContent = '分數 ' + correctCount + ' / ' + total;
  ui.summaryTime.textContent = '作答時間 ' + Math.floor(elapsedSeconds / 60) + ' 分 ' + elapsedSeconds % 60 + ' 秒';
  const hasNextUnit = unitIndex + 1 < currentBook().units.length;
  ui.nextPractice.textContent = hasNextRound ? '下一回' : hasNextUnit ? '下一單元' : '下一冊';
  ui.nextPractice.hidden = !hasNextRound && !hasNextUnit && bookIndex + 1 === books.length;
  if (!timedOut) {
    gameAudio.playVictory();
    spawnSparkles(ui.summary, 18);
  }
}

function advanceQuestion() {
  if (!playing) return;
  if (questionIndex + 1 === questions.length) finishRound();
  else {
    questionIndex++;
    loadQuestion();
  }
}

function checkAnswer() {
  tickClock();
  if (!playing) return;
  if (answered) {
    if (mode === 'practice') advanceQuestion();
    return;
  }
  if (chosen.length < tokens.length) {
    message(`還有 ${tokens.length - chosen.length} 個語塊沒有選。`);
    return;
  }
  const wrongPosition = chosen.findIndex((id, index) => tokens[id] !== tokens[index]);
  solved = wrongPosition === -1;
  const challenge = mode === 'challenge';
  answered = solved || challenge;
  if (solved) correctCount++;
  if (answered) {
    const star = ui.roundStars.children[questionIndex];
    star.dataset.result = solved ? 'correct' : 'incorrect';
    star.setAttribute('aria-label', `第 ${questionIndex + 1} 題，${solved ? '答對' : '答錯'}`);
  }
  if (answered && questionIndex + 1 === questions.length) {
    completedAt = performance.now();
    stopRoundClock();
    gameAudio.stopBGM();
  }

  if (solved) message('答對了！', 'good');
  else if (challenge) message('這題答錯了。', 'wrong');
  else message('看看第 ' + (wrongPosition + 1) + ' 個語塊的位置。調整順序後，再試一次！', 'wrong');
  render();

  answerShake?.cancel();
  if (solved) {
    gameAudio.playCorrect();
    triggerSealMotion('celebrate');
    spawnSparkles(ui.answer);
  } else {
    gameAudio.playWrong();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      answerShake = ui.answer.animate([
        {transform: 'translateX(0)'}, {transform: 'translateX(-6px)'}, {transform: 'translateX(6px)'},
        {transform: 'translateX(-4px)'}, {transform: 'translateX(3px)'}, {transform: 'translateX(0)'},
      ], {duration: 350, easing: 'ease-in-out'});
    }
  }
  if (challenge) advanceTimer = window.setTimeout(advanceQuestion, 650);
}

const pickers = [[ui.book, ui.bookOptions], [ui.unit, ui.unitOptions]];

function showPicker(openButton = null) {
  for (const [button, options] of pickers) {
    const open = button === openButton;
    options.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
}

function populateChoices(container, entries, select) {
  container.replaceChildren(...entries.map((label, index) => {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.textContent = label;
    choice.addEventListener('click', () => {
      gameAudio.playSelect();
      select(index);
    });
    return choice;
  }));
}

function startBook(index) {
  bookIndex = index;
  ui.book.textContent = currentBook().title;
  [...ui.bookOptions.children].forEach((choice, position) => {
    choice.setAttribute('aria-current', String(position === index));
  });
  populateChoices(ui.unitOptions, currentBook().units.map((unit, position) => `Unit ${position + 1}・${unit.title}`), position => {
    startUnit(position);
    if (!gestureDispatching) ui.unit.focus();
  });
  startUnit(0);
}

function startUnit(index) {
  unitIndex = index;
  const icon = document.createElement('span');
  icon.className = 'unit-emblem';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = currentUnit().icon ?? '📘';
  const label = document.createElement('span');
  label.textContent = `Unit ${index + 1}・${currentUnit().title}`;
  ui.unit.replaceChildren(icon, label);
  [...ui.unitOptions.children].forEach((choice, position) => {
    choice.setAttribute('aria-current', String(position === index));
  });
  showPicker();
  populateChoices(ui.practiceRounds, currentUnit().rounds.map((_, position) => `第 ${position + 1} 回`), startRound);
  startRound(0);
}

function updateSetup() {
  ui.roundIntro.textContent = `共 ${currentQuestions().length} 題・${isUntimed() ? '不限時' : '限時 2 分鐘'}`;
  ui.untimedToggle.setAttribute('aria-pressed', String(isUntimed()));
}

function startRound(index) {
  playing = false;
  cancelAdvance();
  stopRoundClock();
  stopGrab();
  answerShake?.cancel();
  clearSparkles();
  solved = false;
  roundIndex = index;
  questionIndex = 0;
  correctCount = 0;
  answered = false;
  [...ui.practiceRounds.children].forEach((choice, position) => {
    choice.setAttribute('aria-pressed', String(position === index));
  });
  ui.round.hidden = true;
  ui.summary.hidden = true;
  updateSetup();
}

function openSetup() {
  ui.difficultyPicker.hidden = mode !== 'challenge';
  updateSetup();
  showScreen('setup');
  resumeMusic();
  ui.setupTitle.focus();
}

function returnHome() {
  showPicker();
  startRound(roundIndex);
  showScreen('home');
  resumeMusic();
  ui.startMenu.focus();
}

function openModes() {
  showPicker();
  showScreen('mode');
  resumeMusic();
  ui.modeTitle.focus();
}

for (const [button, options] of pickers) {
  button.addEventListener('click', () => showPicker(options.hidden ? button : null));
}

document.addEventListener('click', event => {
  const button = event.target.closest('button:enabled');
  if (button && [ui.book, ui.unit, ui.cameraButton, ui.untimedToggle, ui.startMenu, ui.beginRound].includes(button)) {
    gameAudio.playSelect();
  }
}, {capture: true});
document.addEventListener('click', event => {
  if (!event.target.closest('.unit-picker')) showPicker();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const active = pickers.find(([, options]) => !options.hidden);
  if (active) {
    showPicker();
    active[0].focus();
  }
});
ui.translate.addEventListener('click', () => {
  showChinese = !showChinese;
  ui.translate.setAttribute('aria-pressed', String(showChinese));
  ui.translation.hidden = !showChinese;
  gameAudio.playSelect();
});
ui.sealPet.addEventListener('click', () => {
  triggerSealMotion('comfy');
  gameAudio.playSeal();
});
ui.musicToggle.addEventListener('click', () => {
  gameAudio.musicEnabled = !gameAudio.musicEnabled;
  ui.musicToggle.setAttribute('aria-pressed', String(gameAudio.musicEnabled));
  if (!gameAudio.musicEnabled) gameAudio.stopBGM();
  else resumeMusic();
});
ui.effectsToggle.addEventListener('click', () => {
  gameAudio.isMuted = !gameAudio.isMuted;
  ui.effectsToggle.setAttribute('aria-pressed', String(!gameAudio.isMuted));
  if (gameAudio.isMuted) gameAudio.stopSeal();
  else gameAudio.playSelect();
});
function setMode(nextMode) {
  gameAudio.playSelect();
  mode = nextMode;
  openSetup();
}

ui.practiceMode.addEventListener('click', () => setMode('practice'));
ui.challengeMode.addEventListener('click', () => setMode('challenge'));
function setDifficulty(nextDifficulty) {
  if (mode !== 'challenge' || playing || ui.roundSetup.hidden) return;
  difficulty = nextDifficulty;
  ui.easyMode.setAttribute('aria-pressed', String(difficulty === 'easy'));
  ui.hardMode.setAttribute('aria-pressed', String(difficulty === 'hard'));
  ui.difficultyNote.textContent = difficulty === 'easy'
    ? '保留原句的大小寫與標點。'
    : '標點先放好。排好語塊後，第一格的字首會自動大寫。';
}
ui.easyMode.addEventListener('click', () => setDifficulty('easy'));
ui.hardMode.addEventListener('click', () => setDifficulty('hard'));
ui.untimedToggle.addEventListener('click', () => {
  if (playing || ui.roundSetup.hidden) return;
  untimedByMode[mode] = !isUntimed();
  updateSetup();
});
ui.startMenu.addEventListener('click', openModes);
ui.modeBack.addEventListener('click', returnHome);
ui.setupBack.addEventListener('click', openModes);
ui.beginRound.addEventListener('click', beginRound);
ui.backHome.addEventListener('click', returnHome);
ui.check.addEventListener('click', checkAnswer);
ui.restart.addEventListener('click', () => {
  gameAudio.playSelect();
  startRound(roundIndex);
  openSetup();
});
ui.nextPractice.addEventListener('click', () => {
  gameAudio.playSelect();
  if (roundIndex + 1 < currentUnit().rounds.length) startRound(roundIndex + 1);
  else if (unitIndex + 1 < currentBook().units.length) startUnit(unitIndex + 1);
  else if (bookIndex + 1 < books.length) startBook(bookIndex + 1);
  openSetup();
});

const closeRatio = .32;
function isMobileDevice() {
  const {userAgent, userAgentData, maxTouchPoints} = navigator;
  const platform = userAgentData?.platform || navigator.platform || '';
  // iPadOS can send a desktop Mac user agent, including when a mouse is connected.
  return userAgentData?.mobile === true
    || /Android|iPad|iPhone|iPod|Mobile|Tablet|Silk|Kindle|PlayBook/i.test(userAgent)
    || /Android|iOS|iPadOS/i.test(platform)
    || (maxTouchPoints > 1 && /Mac/i.test(platform + userAgent));
}

const tracker = isMobileDevice() ? null : new HandTracker({
  video: ui.video,
  canvas: ui.overlay,
  stateOptions: {closeRatio, releaseRatio: .46, closeFrames: 2, releaseMs: 65, lossMs: 180},
});
ui.cameraButton.hidden = !tracker;
const handsOnScreen = new Map();
const recentTargets = new Map();
let highlighted = new Set();
let gestureDispatching = false;
let grab = null;
let pointerPress = null;
let suppressDragClick = false;

function position(point) {
  const spread = value => Math.max(0, Math.min(1, (value - .12) / .76));
  return {
    x: 2 + spread(point.u) * (document.documentElement.clientWidth - 4),
    y: 2 + spread(point.v) * (document.documentElement.clientHeight - 4),
  };
}

function gripPosition(hand) {
  return position({
    u: (hand.index.u + hand.thumb.u) / 2,
    v: (hand.index.v + hand.thumb.v) / 2,
  });
}

function targetAt({x, y}) {
  return document.elementFromPoint(x, y)?.closest('button:not(:disabled)');
}

function pinchTarget(hand, timestamp) {
  const point = position(hand.index);
  // 選關按鈕以食指當下指到的位置為準，避免沿用上一個按鈕。
  if (document.body.dataset.screen === 'setup') return targetAt(point);
  const recent = recentTargets.get(hand.id);
  if (recent && timestamp - recent.time <= 220 && recent.button.isConnected
      && !recent.button.disabled && recent.button.getClientRects().length) {
    const box = recent.button.getBoundingClientRect();
    const near = point.x >= box.left - 48 && point.x <= box.right + 48
      && point.y >= box.top - 48 && point.y <= box.bottom + 48;
    if (near) return recent.button;
  }
  return targetAt(point) ?? targetAt(gripPosition(hand));
}

function place(element, {x, y}) {
  element.style.transform = `translate(${x}px, ${y}px)`;
}

function drawHand(hand) {
  let dots = handsOnScreen.get(hand.id);
  if (!dots) {
    const index = document.createElement('div');
    const thumb = document.createElement('div');
    index.className = 'hand-dot';
    thumb.className = 'hand-dot thumb-dot';
    ui.handLayer.append(index, thumb);
    dots = {index, thumb};
    handsOnScreen.set(hand.id, dots);
  }
  place(dots.index, position(hand.index));
  place(dots.thumb, position(hand.thumb));
  dots.index.classList.toggle('pinched', hand.pinched);
  dots.thumb.classList.toggle('pinched', hand.pinched);
}

function isInside({x, y}, box, padding = 0) {
  return x >= box.left - padding && x <= box.right + padding
    && y >= box.top - padding && y <= box.bottom + padding;
}

function dropZone(point) {
  if (ui.round.hidden) return null;
  for (const zone of [ui.answer, ui.bank]) {
    if (isInside(point, zone.getBoundingClientRect(), 8)) return zone;
  }
  return null;
}

function previewInsertion(point) {
  const {slot, source} = grab;
  if (slot.parentElement && isInside(point, slot.getBoundingClientRect(), 5)) return;
  const cards = [...ui.answer.querySelectorAll('.chip')].filter(card => card !== source);
  const nextCard = cards.find(card => {
    const box = card.getBoundingClientRect();
    return point.y < box.top - 5
      || (point.y <= box.bottom + 5 && point.x < (box.left + box.right) / 2);
  }) ?? null;
  if (!slot.parentElement || grab.nextCard !== nextCard) {
    if (grab.answerCells) {
      const index = nextCard ? cards.indexOf(nextCard) : cards.length;
      cards.splice(index, 0, slot);
      placeAnswerCells(cards);
    } else {
      ui.answer.insertBefore(slot, nextCard);
    }
    grab.nextCard = nextCard;
  }
}

function placeAnswerCells(cards) {
  grab.answerCells.forEach(({cell, mark, blank}, position) => {
    const content = cards[position] ?? blank;
    if (content.dataset.token !== undefined) {
      content.textContent = answerLabel(Number(content.dataset.token), position);
    }
    cell.replaceChildren(content, ...mark);
  });
}

function clearInsertionPreview() {
  if (!grab.slot.parentElement) return;
  if (grab.answerCells) {
    placeAnswerCells(grab.answerCells.map(({content}) => content));
  } else {
    grab.slot.remove();
  }
}

function updateGrab(point) {
  place(grab.ghost, point);
  let zone = dropZone(point);
  if (zone === ui.answer) {
    previewInsertion(point);
  } else if (grab.slot.parentElement) {
    clearInsertionPreview();
    zone = dropZone(point);
  }
  ui.answer.classList.toggle('drop-target', zone === ui.answer);
  ui.bank.classList.toggle('drop-target', zone === ui.bank);
  return zone;
}

function startGrab(input, inputId, button, point) {
  answerShake?.cancel();
  const ghost = document.createElement('div');
  ghost.className = input === 'pointer' ? 'chip grabbed-chip pointer-ghost' : 'chip grabbed-chip';
  ghost.textContent = button.textContent;
  const slot = document.createElement('span');
  slot.className = 'insert-slot';
  slot.setAttribute('aria-hidden', 'true');
  const box = button.getBoundingClientRect();
  slot.style.width = `${box.width}px`;
  slot.style.height = `${box.height}px`;
  const answerCells = answerMarks ? [...ui.answer.children].map((cell, position) => {
    const [content, ...mark] = cell.children;
    const blank = content.classList.contains('answer-blank') ? content : answerBlank(position);
    return {cell, content, mark, blank};
  }) : null;
  grab = {input, inputId, tokenId: Number(button.dataset.token), source: button, ghost, slot, nextCard: null, answerCells};
  button.hidden = true;
  ui.handLayer.append(ghost);
  ui.answer.classList.add('drop-ready');
  ui.bank.classList.add('drop-ready');
  updateGrab(point);
}

function stopGrab() {
  if (!grab) return;
  clearInsertionPreview();
  grab.source.hidden = false;
  grab.ghost.remove();
  for (const zone of [ui.answer, ui.bank]) {
    zone.classList.remove('drop-ready', 'drop-target');
  }
  grab = null;
}

function dropGrab(point) {
  const zone = updateGrab(point);
  const {tokenId, nextCard} = grab;
  stopGrab();
  tickClock();
  if (!playing || !zone || answered) return;
  if (zone === ui.bank && !chosen.includes(tokenId)) return;

  const remaining = chosen.filter(id => id !== tokenId);
  if (zone === ui.answer) {
    const insertion = nextCard ? remaining.indexOf(Number(nextCard.dataset.token)) : remaining.length;
    remaining.splice(insertion, 0, tokenId);
    gameAudio.playSelect();
  } else {
    gameAudio.playReturn();
  }
  chosen = remaining;
  animatedTokenId = tokenId;
  message('');
  render();
}

function pointerPoint(event) {
  return {x: event.clientX, y: event.clientY};
}

ui.round.addEventListener('pointerdown', event => {
  suppressDragClick = false;
  const button = event.target.closest('.chip:enabled');
  if (!button || !event.isPrimary || event.button !== 0 || grab || pointerPress) return;
  pointerPress = {id: event.pointerId, button, origin: pointerPoint(event)};
});

document.addEventListener('pointermove', event => {
  if (pointerPress?.id !== event.pointerId) return;
  const point = pointerPoint(event);
  if (grab?.input === 'pointer') {
    updateGrab(point);
    return;
  }
  const {button, origin} = pointerPress;
  if (grab || !button.isConnected || button.disabled
      || Math.hypot(point.x - origin.x, point.y - origin.y) < 6) return;
  ui.round.setPointerCapture(event.pointerId);
  suppressDragClick = true;
  startGrab('pointer', event.pointerId, button, origin);
  updateGrab(point);
});

document.addEventListener('pointerup', event => {
  if (pointerPress?.id !== event.pointerId) return;
  pointerPress = null;
  if (grab?.input === 'pointer') dropGrab(pointerPoint(event));
});

function cancelPointer(event) {
  if (pointerPress?.id !== event.pointerId) return;
  pointerPress = null;
  if (grab?.input === 'pointer') stopGrab();
}

document.addEventListener('pointercancel', cancelPointer);
ui.round.addEventListener('lostpointercapture', event => {
  if (event.target === ui.round) cancelPointer(event);
});
ui.round.addEventListener('click', event => {
  if (!suppressDragClick || event.detail === 0) return;
  suppressDragClick = false;
  event.stopImmediatePropagation();
  event.preventDefault();
}, {capture: true});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && grab) {
    pointerPress = null;
    stopGrab();
  }
});
window.addEventListener('blur', () => {
  pointerPress = null;
  if (grab?.input === 'pointer') stopGrab();
});

function clearHands() {
  if (grab?.input === 'hand') stopGrab();
  for (const {index, thumb} of handsOnScreen.values()) {
    index.remove();
    thumb.remove();
  }
  handsOnScreen.clear();
  recentTargets.clear();
  for (const button of highlighted) button.classList.remove('gesture-hover');
  highlighted.clear();
  document.body.classList.remove('gesture-active');
}

tracker?.addEventListener('frame', ({detail: {hands, timestamp}}) => {
  const active = new Set(hands.map(hand => hand.id));
  const nextHighlighted = new Set();
  for (const [id, dots] of handsOnScreen) {
    if (active.has(id)) continue;
    dots.index.remove();
    dots.thumb.remove();
    handsOnScreen.delete(id);
    recentTargets.delete(id);
  }
  for (const hand of hands) {
    drawHand(hand);
    if (grab?.input === 'hand' && grab.inputId === hand.id) {
      const point = hand.opening && hand.releasePoint ? position(hand.releasePoint) : gripPosition(hand);
      updateGrab(point);
    }
    if (grab || hand.pinched) continue;

    const target = hand.pinchRatio <= closeRatio
      ? pinchTarget(hand, timestamp) : targetAt(position(hand.index));
    if (target && hand.pinchRatio > closeRatio) {
      recentTargets.set(hand.id, {button: target, time: timestamp});
    }
    if (target) nextHighlighted.add(target);
  }
  for (const button of highlighted) {
    if (!nextHighlighted.has(button)) button.classList.remove('gesture-hover');
  }
  for (const button of nextHighlighted) {
    if (!highlighted.has(button)) button.classList.add('gesture-hover');
  }
  highlighted = nextHighlighted;
  document.body.classList.toggle('gesture-active', hands.length > 0 && !pointerPress);

  const scrollHand = grab?.input === 'hand' ? hands.find(hand => hand.id === grab.inputId) : hands[0];
  if (!pointerPress && scrollHand && (grab ? !scrollHand.opening : !scrollHand.pinched)) {
    const vertical = scrollHand.index.v;
    if (vertical < .06) window.scrollBy(0, -8);
    if (vertical > .94) window.scrollBy(0, 8);
  }
});

tracker?.addEventListener('pinchstart', ({detail: {hand}}) => {
  if (grab || pointerPress) return;
  const button = pinchTarget(hand, performance.now());
  recentTargets.delete(hand.id);
  if (!button) return;
  if (button.classList.contains('chip')) {
    startGrab('hand', hand.id, button, gripPosition(hand));
    return;
  }
  gestureDispatching = true;
  try {
    button.click();
  } finally {
    gestureDispatching = false;
  }
});

tracker?.addEventListener('pinchend', ({detail: {hand, reason}}) => {
  recentTargets.delete(hand.id);
  if (grab?.input !== 'hand' || grab.inputId !== hand.id) return;
  if (reason !== 'release') {
    stopGrab();
    return;
  }
  dropGrab(hand.releasePoint ? position(hand.releasePoint) : gripPosition(hand));
});

let previewExpanded = true;

function updateCameraPreview(screen = document.body.dataset.screen) {
  const running = Boolean(tracker?.running);
  const inPlay = running && screen === 'play';
  document.body.classList.toggle('camera-running', running);
  ui.previewToggle.hidden = !inPlay;
  ui.previewToggle.setAttribute('aria-expanded', String(previewExpanded));
  ui.previewToggle.textContent = previewExpanded ? '收合視訊' : '展開視訊';
  ui.cameraPreview.classList.toggle('preview-visible', running && (screen === 'home' || (inPlay && previewExpanded)));
}

ui.previewToggle.addEventListener('click', () => {
  if (!tracker?.running || document.body.dataset.screen !== 'play') return;
  previewExpanded = !previewExpanded;
  updateCameraPreview();
  gameAudio.playSelect();
});

function cameraOff() {
  ui.cameraPreview.hidden = true;
  updateCameraPreview();
  ui.cameraButton.setAttribute('aria-pressed', 'false');
  ui.cameraLabel.textContent = '開啟手勢';
  ui.cameraStatus.textContent = '';
  clearHands();
}

tracker?.addEventListener('stop', cameraOff);
tracker?.addEventListener('error', () => {
  ui.cameraStatus.textContent = '手勢辨識中斷，可重新開啟鏡頭。';
});
tracker?.addEventListener('start', () => {
  ui.cameraPreview.hidden = false;
  updateCameraPreview();
  ui.cameraLabel.textContent = '關閉手勢';
  ui.cameraStatus.textContent = '食指對準雪球，拇指與食指捏一下試試看。作答時捏住語塊移動，鬆開放下。';
});

ui.cameraButton.addEventListener('click', async () => {
  if (!tracker || document.body.dataset.screen !== 'home') return;
  if (tracker.running || tracker.starting) {
    tracker.stop();
    return;
  }
  ui.cameraButton.setAttribute('aria-pressed', 'true');
  ui.cameraLabel.textContent = '取消開啟';
  ui.cameraStatus.textContent = '正在開啟鏡頭並載入手勢辨識…';
  try {
    await tracker.start();
  } catch (error) {
    cameraOff();
    if (!navigator.mediaDevices?.getUserMedia) {
      ui.cameraStatus.textContent = '請用 HTTPS 網址或 localhost 開啟手勢。';
    } else if (error.name === 'NotAllowedError') {
      ui.cameraStatus.textContent = '請在瀏覽器允許鏡頭權限，再開啟手勢。';
    } else if (['NotFoundError', 'NotReadableError'].includes(error.name)) {
      ui.cameraStatus.textContent = '無法使用鏡頭。確認已連接鏡頭，且未被其他程式占用。';
    } else {
      ui.cameraStatus.textContent = '手勢辨識載入失敗。請確認網路連線後重試。';
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (tracker?.running || tracker?.starting)) {
    tracker.stop();
    ui.cameraStatus.textContent = '切離遊戲時已關閉鏡頭。回來可重新開啟手勢。';
  }
});

window.addEventListener('pagehide', () => {
  tracker?.stop();
  gameAudio.stopBGM();
  gameAudio.stopSeal();
});
function unlockMusic(event) {
  if (event.target instanceof Node && ui.musicToggle.contains(event.target)) return;
  resumeMusic();
}

document.addEventListener('click', unlockMusic, {capture: true});
document.addEventListener('keydown', unlockMusic, {capture: true});
window.addEventListener('pageshow', resumeMusic);
populateChoices(ui.bookOptions, books.map(book => book.title), index => {
  startBook(index);
  if (!gestureDispatching) ui.book.focus();
});
startBook(0);
for (const art of ui.modeScreen.querySelectorAll('.mode-illustration')) {
  art.prepend(ui.sealScene.querySelector('.seal').cloneNode(true));
}
showScreen('home');
resumeMusic();

setupScreenshots(get('screenshot-status'));
})();
