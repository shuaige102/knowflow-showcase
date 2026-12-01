/* Procedural airport acoustics. All pitches are Hz and all timing uses the audio clock. */
(function () {
  "use strict";

  const limit = (n, min, max) => Math.max(min, Math.min(max, n));
  const tunings = [0.96, 1.035, 1.005];

  window.makeAirportAudio = function () {
    let ctx, master, limiter, sceneLevel, scene, cues, noises, drone, motor, transmission;
    let road, tyres, spray, ventilation, jet, wheelBand, slipBand, windBand, driveFilter, driveLevel, gearLevel;
    let slipPosition;
    let muted = false, running = false, lastUpdate = -1, lastSpeed = 0, load = 0, boostUntil = 0;
    let knockIndex = 0, boostIndex = 0;
    let previousRoadPosition=null;
    const voices = new Set();
    const targets = new WeakMap();
    const reflections = [];

    function gain(amount, output) {
      const node = ctx.createGain();
      node.gain.value = amount;
      if (output) node.connect(output);
      return node;
    }

    function filter(kind, hz, q = 0.7) {
      const node = ctx.createBiquadFilter();
      node.type = kind;
      node.frequency.value = hz;
      node.Q.value = q;
      return node;
    }

    function pan(value, output) {
      if (!ctx.createStereoPanner) return output;
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = value;
      stereo.connect(output);
      return stereo;
    }

    // Two early reflections place sound under a roof. There is no feedback loop.
    function hall(output, amount) {
      const input = gain(1, output);
      const top = filter("lowpass", 2000);
      const send = gain(amount, top);
      reflections.push(send.gain);
      input.connect(send);
      [[0.046, -0.68, 1], [0.093, 0.72, 0.54]].forEach(([seconds, side, mix]) => {
        const delay = ctx.createDelay(0.12);
        delay.delayTime.value = seconds;
        top.connect(delay);
        delay.connect(gain(mix, pan(side, output)));
      });
      return input;
    }

    function smooth(param, value, response) {
      if (targets.get(param) === value) return;
      targets.set(param, value);
      param.setTargetAtTime(value, ctx.currentTime, response);
    }

    function fade(param, value, seconds) {
      const now = ctx.currentTime;
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
      else {
        const present = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(present, now);
      }
      param.linearRampToValueAtTime(value, now + seconds);
    }

    function startLoopNoise(type, hz, q, offset, output) {
      const src = ctx.createBufferSource();
      src.buffer = noises;
      src.loop = true;
      src.loopStart = 160 / ctx.sampleRate;
      const band = filter(type, hz, q);
      const volume = gain(0, output);
      src.connect(band);
      band.connect(volume);
      src.start(0, offset);
      return {volume: volume.gain, band};
    }

    function oscillator(wave, hz, output) {
      const source = ctx.createOscillator();
      if (typeof wave === "string") source.type = wave;
      else source.setPeriodicWave(wave);
      source.frequency.value = hz;
      source.connect(output);
      source.start();
      return source;
    }

    function build() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      master = gain(muted ? 0 : 0.82, ctx.destination);
      limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 12;
      limiter.ratio.value = 3;
      limiter.attack.value = 0.008;
      limiter.release.value = 0.12;
      limiter.connect(master);
      sceneLevel = gain(0, limiter);
      scene = hall(sceneLevel, 0.13);
      cues = hall(limiter, 0.13);

      // One seamless noise loop feeds tyres, vents, the outside apron and transients.
      const len = Math.ceil(ctx.sampleRate * 2.75);
      noises = ctx.createBuffer(1, len, ctx.sampleRate);
      const samples = noises.getChannelData(0);
      let slow = 0;
      for (let n = 0; n < len; n++) {
        const white = Math.random() * 2 - 1;
        slow = slow * 0.93 + white * 0.07;
        samples[n] = white * 0.44 + slow * 0.92;
      }
      for (let n = 0; n < 160; n++) {
        const mix = n / 160;
        samples[len - 160 + n] = samples[len - 160 + n] * (1 - mix) + samples[n] * mix;
      }

      const air = startLoopNoise("bandpass", 430, 0.48, 0.4, pan(-0.28, scene));
      ventilation = air.volume;
      const apron = startLoopNoise("lowpass", 285, 0.55, 1.26, pan(0.70, scene));
      jet = apron.volume;
      drone = oscillator("sine", 68.6, gain(0.008, pan(0.44, scene)));
      const wobble = oscillator("sine", 0.13, gain(1.5, drone.frequency));
      wobble.detune.value = -10;

      driveFilter = filter("lowpass", 620, 0.62);
      driveFilter.connect(scene);
      driveLevel = gain(0.028, driveFilter);
      gearLevel = gain(0.012, driveFilter);
      // A mellow uneven firing cycle and a quieter gear mesh give a readable throttle.
      const harmonics = new Float32Array([0, 0.18, 0.96, 0.15, 0.32, 0.08, 0.13, 0.045, 0.04]);
      motor = oscillator(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics), 39, driveLevel);
      transmission = oscillator("triangle", 118, gearLevel);
      oscillator("sine", 5.2, gain(0.58, motor.frequency));
      oscillator("sine", 3.1, gain(1.1, transmission.frequency));
      const surface = startLoopNoise("bandpass", 490, 0.49, 0.11, scene);
      road = surface.volume;
      wheelBand = surface.band;
      slipPosition = pan(0, scene);
      const friction = startLoopNoise("bandpass", 920, 1.7, 0.86, slipPosition);
      tyres = friction.volume;
      slipBand = friction.band;
      oscillator("sine", 4.8, gain(61, slipBand.frequency));
      const exhaust = startLoopNoise("bandpass", 720, 0.54, 1.89, scene);
      spray = exhaust.volume;
      windBand = exhaust.band;
    }

    function activate() {
      try {
        if (!ctx) build();
        if (ctx && (ctx.state === "suspended" || ctx.state === "interrupted")) {
          ctx.resume().catch(() => {});
        }
      } catch (_) {
        // Browsers without a usable output device still display all race cues.
      }
    }

    function stopVoices() {
      if (!ctx) return;
      voices.forEach(voice => {
        fade(voice.level.gain, 0, 0.016);
        try { voice.source.stop(ctx.currentTime + 0.02); } catch (_) {}
      });
    }

    function silence() {
      running = false;
      previousRoadPosition=null;
      lastUpdate = -1;
      lastSpeed = 0;
      load = 0;
      boostUntil = 0;
      if (!sceneLevel) return;
      for(const send of reflections)smooth(send,.13,.09);
      fade(sceneLevel.gain, 0, 0.036);
      stopVoices();
    }

    function engine(speed, active, drifting, car) {
      if (!sceneLevel) return;
      if (!active) {
        if (running) silence();
        return;
      }
      const t = ctx.currentTime;
      speed = limit(Number(speed) || 0, 0, 56);
      if (!running) {
        running = true;
        lastSpeed = speed;
        lastUpdate = -1;
        fade(sceneLevel.gain, 1, 0.09);
      }
      const dt = lastUpdate < 0 ? 1 / 30 : t - lastUpdate;
      if (dt < 1 / 36) return;
      const sampledAcceleration = (speed - lastSpeed) / Math.max(dt, 0.014);
      const acceleration = Number.isFinite(car?.acceleration) ? car.acceleration : sampledAcceleration;
      const velocity = limit(speed / 40.5, 0, 1);
      const thrust = car && typeof car.boost === "number" ? car.boost > 0 : t < boostUntil;
      const inferredPedal = acceleration > 0.6 ? 1 : acceleration < -0.6 ? 0 : 0.38;
      const throttle = Number.isFinite(car?.throttle) ? limit(car.throttle, 0, 1) : inferredPedal;
      const braking = Boolean(car?.braking);
      const power = 0.05 + throttle * (0.51 + 0.44 * limit(acceleration / 8, 0, 1));
      const targetLoad = braking ? 0.03 : thrust ? 1 : power;
      load += (targetLoad - load) * (1 - Math.exp(-Math.min(dt, 0.25) * 6));
      const rpm = 37 + speed * 1.86 + load * 10;
      smooth(motor.frequency, rpm, 0.09);
      smooth(transmission.frequency, rpm * 2.97 + velocity * 9, 0.11);
      smooth(driveFilter.frequency, 350 + load * 730 + velocity * 320, 0.12);
      smooth(driveLevel.gain, 0.024 + velocity * 0.041 + load * 0.038, 0.085);
      smooth(gearLevel.gain, 0.004 + load * velocity * 0.023, 0.10);
      const distance=car?.s || 0;
      const apron=limit((distance-520)/30,0,1),coast=limit((distance-1218)/45,0,1);
      const hangar=window.LastCall?.route?.hangarCover?.(distance) || 0;
      const room=.13*(1-apron)+.024*apron+.29*hangar;
      for(const send of reflections)smooth(send,room,.07);
      const theme=car?.course?.theme;
      const bridge=limit((distance-351)/10,0,1)*(1-apron);
      smooth(wheelBand.frequency, 220 + velocity * 735 + bridge*165-apron*85+coast*45, 0.16);
      smooth(road, velocity * (0.12 + velocity * 0.12 + bridge*.025), 0.12);
      const hasSlipAngle = Number.isFinite(car?.slipAngle);
      const slip = hasSlipAngle ? limit((Math.abs(car.slipAngle) - 0.055) / 0.33, 0, 1) :
        limit(Math.abs(car?.lateral ?? 4.76) / 7, 0, 1);
      const brakeScrub = braking ? 0.15 * limit(-acceleration / 18, 0, 1) : 0;
      const cornerScrub = hasSlipAngle ? .46*Math.pow(slip,.77) : 0;
      const tyreGain = hasSlipAngle ? Math.max(brakeScrub,cornerScrub) : drifting ? .28 : brakeScrub;
      smooth(tyres, tyreGain * limit(speed / 8, 0, 1), drifting ? 0.055 : 0.095);
      smooth(slipBand.frequency, 600 + velocity * 370 + slip * 405, 0.115);
      if (slipPosition.pan) smooth(slipPosition.pan, hasSlipAngle ? limit(car.slipAngle * 0.9, -0.32, 0.32) : 0, 0.13);
      smooth(spray, thrust ? .42 : car?.miniBoost>0 ? .28 : 0, thrust ? .095 : car?.miniBoost>0 ? .032 : .12);
      const air=theme==="wind"?145:theme==="summit"?75:0;
      smooth(windBand.frequency, 560 + velocity * 570+air-hangar*145, 0.16);
      const windowPass = 0.5 + 0.5 * Math.sin(distance * 0.013 - 2);
      const breeze=theme==="cargo"?.017:theme==="wind"?.05+.016*Math.sin(distance*.085):theme==="summit"?.012:.031+.015*Math.sin(t*.68);
      smooth(ventilation, (0.048 + 0.014 * (1 - velocity))*(1-.76*apron)+coast*breeze, 0.5);
      smooth(jet, (0.017 + 0.047 * windowPass * windowPass + bridge*.045+apron*.042)*(1-coast*.90)*(1-.62*hangar), 0.32);
      const joints=window.LastCall?.route.bridgeJoints;
      if(joints && previousRoadPosition!==null && speed>2 && distance-previousRoadPosition<12 &&
         joints.some(s=>previousRoadPosition+.58<s && distance+.58>=s)){
        const level=.055+velocity*.075;
        for(const [delay,weight] of [[0,1],[1.16/speed,.70]]){
          voice({wave:"triangle",pitch:122,endPitch:48,time:.072,attack:.003,level:level*weight,delay});
          voice({noise:true,pitch:610,endPitch:200,time:.046,quality:.68,attack:.003,level:level*weight*.75,delay});
        }
      }
      previousRoadPosition=distance;
      lastSpeed = speed;
      lastUpdate = t;
    }

    // One-shot sources release themselves; a shared hall supplies the short room tail.
    function voice(options) {
      if (!cues || muted) return;
      const {wave = "sine", pitch, endPitch = pitch, time, level, delay = 0, attack = 0.008,
        noise = false, quality = 1.1, output = cues} = options;
      const start = ctx.currentTime + delay;
      const source = noise ? ctx.createBufferSource() : ctx.createOscillator();
      const nodes = [];
      let pitchControl;
      if (noise) {
        source.buffer = noises;
        const band = filter("bandpass", pitch, quality);
        source.connect(band);
        nodes.push(band);
        pitchControl = band.frequency;
      } else {
        source.type = wave;
        pitchControl = source.frequency;
      }
      pitchControl.setValueAtTime(pitch, start);
      pitchControl.exponentialRampToValueAtTime(endPitch, start + time);
      const levelNode = gain(0, output);
      (nodes[0] || source).connect(levelNode);
      const volume = levelNode.gain;
      volume.setValueAtTime(0, start);
      volume.linearRampToValueAtTime(level, start + attack);
      volume.exponentialRampToValueAtTime(0.0001, start + time);
      volume.linearRampToValueAtTime(0, start + time + 0.007);
      const record = {source, level: levelNode};
      voices.add(record);
      source.onended = () => {
        voices.delete(record);
        source.disconnect();
        nodes.forEach(node => node.disconnect());
        levelNode.disconnect();
      };
      if (noise) source.start(start, Math.random() * 1.1);
      else source.start(start);
      source.stop(start + time + 0.012);
    }

    function bell(pitch, delay, level, duration = 0.6) {
      voice({pitch, delay, time: duration, level});
      voice({pitch: pitch * 2.39, endPitch: pitch * 2.35, delay,
        time: duration * 0.40, level: level * 0.19, attack: 0.004});
    }

    return {
      activate, engine, silence,
      mute(value) {
        muted = Boolean(value);
        if (master) fade(master.gain, muted ? 0 : 0.82, 0.013);
        if (muted) stopVoices();
      },
      countdown(last) {
        if (last) {
          bell(587.33, 0, 0.12, 0.30);
          bell(880, 0.055, 0.055, 0.32);
        } else {
          bell(392, 0, 0.08, 0.14);
        }
      },
      impact(type = "cone") {
        if (!ctx || muted) return;
        boostUntil = 0;
        const scale = tunings[knockIndex++ % tunings.length];
        if (type === "trolley") {
          // The luggage cart's steel chassis gives a low thump and two short, inharmonic tube resonances.
          voice({noise: true, pitch: 860 * scale, endPitch: 290, time: 0.20, level: 0.66, attack: 0.004});
          voice({wave: "triangle", pitch: 117 * scale, endPitch: 53, time: 0.20, level: 0.19});
          voice({pitch: 308 * scale, endPitch: 300 * scale, time: 0.32, level: 0.084, attack: 0.004});
          voice({pitch: 691 * scale, endPitch: 678 * scale, time: 0.19, level: 0.041, delay: 0.013});
          return;
        }
        const hard = type === "case";
        voice({noise: true, pitch: (hard ? 710 : 410) * scale, endPitch: 156,
          time: hard ? 0.18 : 0.11, level: hard ? 0.73 : 0.56, attack: 0.003, quality: 0.8});
        voice({wave: "triangle", pitch: (hard ? 191 : 128) * scale,
          endPitch: hard ? 85 : 51, time: hard ? 0.16 : 0.10, level: 0.17});
        if (hard) {
          voice({noise: true, pitch: 2300 * scale, endPitch: 1260,
            time: 0.11, level: 0.30, delay: 0.025, quality: 2.1});
        }
      },
      miniCharged() {
        voice({wave:"sine",pitch:720,endPitch:990,time:.085,attack:.004,level:.055});
      },
      packRip(strength){
        voice({noise:true,pitch:2700+strength*1700,endPitch:930,time:.028+strength*.07,
          attack:.002,quality:1.3,level:.09+strength*.14});
        if(strength===1)voice({noise:true,pitch:1100,endPitch:380,time:.13,delay:.035,attack:.006,level:.12});
      },
      garageWin(fresh){
        const notes=fresh?[392,494,659]:[392,440];
        notes.forEach((hz,i)=>bell(hz,i*.075,.066,.29));
      },
      miniBoost() {
        voice({noise:true,pitch:1620,endPitch:500,time:.22,attack:.004,quality:.82,level:.34});
        voice({wave:"triangle",pitch:98,endPitch:176,time:.13,attack:.004,level:.11});
      },
      boost(id) {
        if (!ctx) return;
        boostUntil = ctx.currentTime + 1.4;
        const scale = tunings[boostIndex++ % tunings.length];
        if(id==="FXX"){
          voice({wave:"sine",pitch:135,endPitch:43,time:.24,attack:.006,level:.19});
          voice({noise:true,pitch:1770,endPitch:320,time:.21,delay:.042,level:.24,quality:.72});
        }else if(id==="ONE"){
          voice({wave:"triangle",pitch:260,endPitch:1310,time:.19,attack:.009,level:.11});
          voice({noise:true,pitch:3000,endPitch:1050,time:.085,delay:.12,level:.15,quality:2});
        }else if(id==="WR"){
          bell(415.3,.015,.069,.46);bell(622.3,.070,.044,.61);
          voice({wave:"sine",pitch:94,endPitch:48,time:.33,attack:.018,level:.15});
        }
        voice({noise: true, pitch: 440 * scale, endPitch: 1620 * scale,
          time: 0.28, level: 0.75, attack: 0.043, quality: 0.9});
        voice({wave: "triangle", pitch: 78, endPitch: 163 * scale,
          time: 0.28, level: 0.13, attack: 0.039});
      },
      sector(index) {
        // Soft two-note terminal call answers the signage as the player crosses a zone boundary.
        const note = index === 2 ? 440 : 392;
        bell(note * 1.5, 0, 0.052, 0.62);
        bell(note, 0.22, 0.048, 0.72);
      },
      end(win) {
        silence();
        if (win) {
          [392, 493.88, 587.33].forEach((pitch, i) => bell(pitch, i * 0.11, 0.10 - i * 0.008, 0.75));
        } else {
          bell(392, 0, 0.085, 0.56);
          bell(293.66, 0.19, 0.075, 0.62);
        }
      }
    };
  };
})();
