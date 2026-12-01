/* Hill Pass Trail driving dynamics, shared by the airport and Rainridge courses.
 * Derived from the local Rainridge Rally edition. See ../LICENSE and ../NOTICE.txt.
 * Track coordinates follow forward distance and a lateral offset positive to the driver's right.
 */
(function (root) {
  "use strict";
  const PV = root.PV = root.PV || {};
  const chargeSeconds = .22, spraySeconds = .46;
  const stock=Object.freeze({launch:1,top:1,grip:1,spray:1,endurance:1});
  PV.DrivingDynamics = class DrivingDynamics {
    constructor(tune=stock){this.tune=tune || stock;}
    reset() {
      this.rigClock=0;this.miniCount=0;
      this.gameMode = this.gameMode || 'stage';
      this.s = 38.0; this.lat = 0.0; this.speed = this.gameMode === 'cruise' ? 35.2 : 25;
      this.latVel = 0.0; this.yawRate = 0.0; this.slipAngle = 0.0;
      this.driftAngle = 0.0; this.steerInput = 0.0; this.wheelSpin = 0.0;
      this.bodyRoll = 0.0; this.bodyRollVel = 0.0;
      this.bodyPitch = 0.0; this.bodyPitchVel = 0.0;
      this.suspBounce = 0.0; this.suspVel = 0.0;
      this.wheelJounce = [0, 0, 0, 0]; this.wheelJounceVel = [0, 0, 0, 0];
      this.weightShift = 0.0; this.gripFactor = 0.85; this.isBraking = false;
      this.brakeGlow = 0.0; this.backfireTimer = 0.0;
      this.pos = [0, 0, 0]; this.yaw = 0; this.pitch = 0; this.bank = 0;
      this.fwd = [0, 0, 1]; this.right = [-1, 0, 0];
      this.boost = 100.0; this.boosting = false;
      this.courseAngle = 0;
      this.cornerGrip = 11;
      this.contactSide = 0;
      this.impactSeverity = 0;
      this.impactSpeedLoss = 0;
      this.impactCount = 0;
      this.boost = this.gameMode === 'cruise' ? 100.0 : 45.0;
      this.driftScore = 0; this.driftCombo = 1.0; this.driftBank = 0;
      this.lastBankedPts = 0; this.wallHitEvent = false; this.lostBankPts = 0;
      this.checkpointEvent = false; this.roadCurv = 0; this._driftGrace = 0;
      this.checkpoints = 0; this.nextCheckpointS = 400.0;
      this.inPuddle = false; this.puddleIntensity = 0.0;
      this.driftHoldTimer = 0.0; this.autoDemo = true;
      this.prevThrottle = 0.0; this.backfireEvent = false;
      this.perfectDriftEvent = false; this.checkpointWarned = false;
      this.driftReleaseCount = 0;
      this.cancelDriftRelease('reset');
    }

    cancelDriftRelease(reason) {
      this.miniTime=this.miniWindow=this.miniBuffer=this.miniHold=0;
      this.driftReleaseHold = 0;
      this.driftReleasePeak = 0;
      this.driftReleaseEvent = null;
      this.driftReleaseCancelReason = reason;
    }

    get miniCharge() { return this.miniHold / chargeSeconds; }
    get driftReleaseArmed() { return this.driftReleaseHold + 1e-9 >= .32; }

    updateMiniBoost(dt, input, handbrake) {
      this.miniWindow = Math.max(0, this.miniWindow - dt);
      this.miniTime = Math.max(0, this.miniTime - dt);
      this.miniBuffer = Math.max(0, this.miniBuffer - dt);
      if (this.autoDemo || this.contactSide || this.speed < 10 || input.brake > .08 || input.boost) {
        this.miniTime=this.miniWindow=this.miniBuffer=this.miniHold=0;
        return false;
      }
      if (input.miniTap) this.miniBuffer = .16;
      if (handbrake) {
        this.miniWindow = this.miniTime = 0;
        const angle = Math.abs(this.driftAngle);
        if (angle >= .12 && this.speed >= 12) {
          this.miniHold = Math.min(chargeSeconds, this.miniHold + dt);
        } else if (this.miniCharge < 1) this.miniHold = 0;
        return false;
      }
      // Let the key release trigger the spray while the rear axle is still sliding.
      if (this.miniCharge === 1) this.miniWindow = .85;
      this.miniHold = 0;
      if (this.miniWindow > 0 && this.miniBuffer > 0) {
        this.miniTime = spraySeconds;
        this.miniWindow = this.miniBuffer = 0;
        return true;
      }
      return false;
    }

    updateCleanExit(dt, handbrake, wetness) {
      // Score a clean exit and settle the tire effects when the body actually straightens.
      const angle = Math.abs(this.driftAngle);
      if (this.autoDemo || this.speed < 14) {
        this.driftReleaseHold = this.driftReleasePeak = 0;
      } else if (angle >= .16) {
        this.driftReleaseHold += dt;
        this.driftReleasePeak = Math.max(this.driftReleasePeak, angle);
      } else if (angle <= .10 || !this.driftReleaseArmed) {
        if (this.driftReleaseArmed && !handbrake) {
          this.driftReleaseEvent = {
            id: ++this.driftReleaseCount, peakAngle: this.driftReleasePeak,
            intensity: Math.min(1, .20 + Math.max(0, this.driftReleasePeak - .16) / .48 * .80),
            wetness: Math.max(0, Math.min(1, wetness))
          };
        }
        this.driftReleaseHold = this.driftReleasePeak = 0;
      }
    }

    consumeDriftRelease() {
      const event = this.driftReleaseEvent;
      this.driftReleaseEvent = null;
      return event;
    }

    step(dt, input, track) {
      const clampedDt = Math.min(0.05, Math.max(0.001, dt));
      this.rigClock+=clampedDt;
      const sp = track.sampleAtS(this.s);
      if (!sp) return;
      const race = this.gameMode === 'stage';
      const userActive = Math.abs(input.steer) > 0.05 || input.throttle > 0.05 || input.brake > 0.05 || input.handbrake || input.boost;
      if (race || userActive) this.autoDemo = false;

      let throttle = input.throttle, brake = input.brake, steer = input.steer, handbrake = input.handbrake, wantBoost = input.boost;

      if (this.autoDemo) {
        const spAhead = track.sampleAtS(this.s + 18.0);
        let dyaw = spAhead ? (spAhead.yaw - sp.yaw) : 0;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        steer = Math.max(-0.85, Math.min(0.85, -dyaw * 2.5 - this.lat * 0.25));
        throttle = this.speed < 36.2 ? 0.90 : 0.55;
        handbrake = Math.abs(dyaw) > 0.16;
      }

      if (this.driftHoldTimer > 0) {
        this.driftHoldTimer = Math.max(0, this.driftHoldTimer - clampedDt);
        handbrake = true; steer = -0.85; throttle = 0.92;
      }
      if (race) {
        // Left-foot braking and the handbrake both load the tires. Full engine
        // torque and nitro cannot pull the car through a locked rear axle.
        throttle *= (1 - brake) * (handbrake ? 0.25 : 1);
        if (brake > 0.08 || handbrake) wantBoost = false;
      }

      if (this.prevThrottle > 0.6 && throttle < 0.2 && this.speed > 22) this.backfireEvent = true;
      this.prevThrottle = throttle;
      this.isBraking = brake > 0.12 || handbrake;
      this.brakeGlow += ((this.isBraking ? 1.0 : 0.0) - this.brakeGlow) * Math.min(1, clampedDt * 12.0);
      if (this.backfireEvent) this.backfireTimer = 0.16;
      else this.backfireTimer = Math.max(0, this.backfireTimer - clampedDt);

      // 1. Realistic Steering Actuator Latency + Speed-Sensitive Lock
      const steerResp = Math.abs(steer) > Math.abs(this.steerInput) ? 6.8 : 9.8;
      this.steerInput += (steer - this.steerInput) * Math.min(1, clampedDt * steerResp);
      const speedSteerScale = 1.0 / (1.0 + this.speed * 0.016);

      // Boost Economy: Stage mode rewards skill driving with boost; Free Cruise stays unlimited
      if (this.gameMode === 'cruise') {
        this.boost = 100.0;
        this.boosting = !!wantBoost;
      } else {
        if (wantBoost && this.boost > 2.0) {
          this.boosting = true;
          this.boost = Math.max(0.0, this.boost - 28.0 * clampedDt / this.tune.endurance);
        } else {
          this.boosting = false;
          if (!this.isBraking && this.speed > 18.0) {
            this.boost = Math.min(100.0, this.boost + 1.8 * clampedDt);
          }
        }
      }

      // 2. Biome-Specific Surface Grip & Hydroplaning / Mud Shoulder Detection
      const segWet = sp.seg ? sp.seg.wet : 0.44;
      const tId = sp.seg ? (sp.seg.themeId || 0) : 0;
      const biomeGrip = (tId === 1) ? 0.78 : (tId === 4 ? 0.87 : (tId === 5 ? 0.95 : 0.90));
      const halfWidth = track.roadHalfWidth ?? PV.TRACK_CFG.ROAD_HALF_W;
      const onShoulder = Math.abs(this.lat) > (track.shoulderStart ?? halfWidth - 1.45);
      const puddleDrag = this.inPuddle ? (2.8 * this.puddleIntensity * (this.speed / 30.0)) : 0.0;
      const shoulderDrag = onShoulder ? (4.2 * (this.speed / 28.0)) : 0.0;
      const roadWetness = PV.LIGHT && Number.isFinite(PV.LIGHT.wetness) ? PV.LIGHT.wetness : segWet;
      const wetFraction = Math.max(0, Math.min(1, (roadWetness - 0.25) / 0.75));
      const surfaceGrip = race
        ? biomeGrip * (1 - 0.15 * segWet - 0.18 * wetFraction) * (this.inPuddle ? 1 - 0.18 * wetFraction : 1) * (onShoulder ? 0.74 : 1)
        : biomeGrip * (1.0 - segWet * 0.24) * (this.inPuddle ? 0.74 : 1.0) * (onShoulder ? 0.64 : 1.0);
      this.gripFactor = surfaceGrip;
      this.cornerGrip = 15.5 * surfaceGrip * this.tune.grip;

      // 3. Longitudinal Dynamics + Real Rally Grade Gravity + Weight Transfer (Braking -> Nose Dive; Throttle -> Rear Squat)
      const firedMini = this.updateMiniBoost(clampedDt, input, handbrake);
      const maxSpeed = (this.boosting ? 56.0 : this.miniTime>0 ? 46.5 : 40.5) * (sp.seg.speedScale ?? 1) * this.tune.top;
      const driveForce = race
        ? (this.boosting ? 17.5 : 11.2) * (1 - 0.38 * Math.min(1, this.speed / maxSpeed))
        : (this.boosting ? 24.5 : 16.8);
      const serviceBrake = brake * (race ? this.cornerGrip : 21.5 * (0.65 + 0.35 * surfaceGrip));
      const handbrakeDrag = handbrake ? (race ? Math.min(0.85 * this.cornerGrip, 7 + 0.11 * this.speed) : 3.8) : 0;
      // Both brakes act through the same four contact patches.
      const brakeForce = race ? Math.max(serviceBrake, handbrakeDrag) : serviceBrake + handbrakeDrag;
      const driftScrub = Math.abs(this.driftAngle) * 5.2 * (this.speed / 30.0);
      const gradeGravity = -9.81 * Math.sin(sp.pitch || 0) * 0.62;
      const accel = (throttle * driveForce * this.tune.launch * (0.72 + 0.28 * surfaceGrip))
                  - brakeForce
                  - puddleDrag - shoulderDrag - driftScrub + gradeGravity;
      const aeroDrag = 0.0072 * this.speed * this.speed + 1.05;
      const sprayFraction = this.miniTime / spraySeconds;
      const sprayForce = sprayFraction > 0 ? (3 + 15 * sprayFraction) * this.tune.spray : 0;
      const longAccel = accel + sprayForce - aeroDrag * 0.25;
      const aboveBoostCutoff = !this.autoDemo && this.speed > maxSpeed;
      this.speed += (aboveBoostCutoff ? Math.min(-3.5, longAccel) : longAccel) * clampedDt;
      if (this.autoDemo) {
        const demoTarget = Math.max(29.0, Math.min(41.5, 35.5 - Math.sin(sp.pitch || 0) * 24.0));
        this.speed += (demoTarget - this.speed) * clampedDt * 2.2;
      } else {
        this.speed = aboveBoostCutoff ? Math.max(0, this.speed) : Math.max(0, Math.min(maxSpeed, this.speed));
      }

      // Longitudinal weight shift: +1 = heavy front load (braking), -1 = heavy rear squat (hard accel)
      const targetShift = Math.max(-1.0, Math.min(1.0, (brake * 1.15 + (handbrake ? 0.35 : 0.0) - throttle * 0.85 - Math.sin(sp.pitch || 0) * 0.85)));
      this.weightShift += (targetShift - this.weightShift) * Math.min(1, clampedDt * 7.2);

      const lookStep = Math.max(4.0, this.speed * 0.25);
      const spNext = track.sampleAtS(this.s + lookStep);
      let roadCurv = 0, dPitchDs = 0;
      if (spNext) {
        let dy = spNext.yaw - sp.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        roadCurv = dy / lookStep;
        dPitchDs = ((spNext.pitch || 0) - (sp.pitch || 0)) / lookStep;
      }
      // Vertical crest / dip G-load (negative on camelback crest -> suspension unloads; positive in valley dip -> compresses!)
      const crestG = Math.max(-1.4, Math.min(1.4, dPitchDs * this.speed * this.speed * 0.022));
      this.crestG = crestG;
      this.roadCurv = roadCurv;

      // 4. Slip-Angle, Trail-Brake Weight Transfer & Counter-Steer Stabilized Rally Drift Physics
      const spdNorm = Math.min(1.0, this.speed / 15.0);
      const frontBite = 1.0 + Math.max(0, this.weightShift) * 0.38;
      // Positive steer rotates the body toward negative world yaw.
      const steerSlip = this.steerInput * this.driftAngle;
      const isCounterSteer = Math.abs(this.driftAngle) > 0.14 && (race ? steerSlip > 0.02 : steerSlip < -0.02);
      const rearGrip = surfaceGrip * this.tune.grip * (handbrake ? 0.38 : (isCounterSteer ? 0.96 : (1.0 - throttle * 0.18)));
      const hydroTug = this.inPuddle ? Math.sin(this.s * 0.75) * 0.09 * this.puddleIntensity * spdNorm : 0.0;
      const yawGain = handbrake ? 2.55 : (isCounterSteer ? 1.12 : 1.56);
      const desiredYawRate = (-this.steerInput * speedSteerScale * yawGain * frontBite + hydroTug) * spdNorm;
      const yawStiff = handbrake ? 4.2 : (isCounterSteer ? 7.6 : (6.0 * (0.65 + 0.35 * rearGrip)));
      this.yawRate += (desiredYawRate - this.yawRate) * Math.min(1, clampedDt * yawStiff);
      const snowSlide = (tId === 1) ? 1.15 : 1.0;
      const targetDrift = Math.max(-0.64, Math.min(0.64, this.yawRate * (handbrake ? 0.34 : 0.23) * snowSlide / Math.max(0.42, rearGrip)));
      const driftRate = handbrake ? 4.6 : (isCounterSteer ? 3.2 : 5.4);
      this.driftAngle += (targetDrift - this.driftAngle) * Math.min(1, clampedDt * driftRate);
      this.slipAngle = this.driftAngle;

      // 5. Lateral Velocity & Centrifugal Cornering Inertia
      if (this.autoDemo) {
        const targetLat = Math.max(-1.6, Math.min(1.6, -roadCurv * 65.0));
        this.lat += (targetLat - this.lat) * Math.min(1, clampedDt * 3.2);
        this.latVel = (targetLat - this.lat) * 2.4;
      } else if (race) {
        // The road bends away under the car. Steering must supply its inward
        // acceleration; braking mid-turn reserves some of the same tire force.
        const lowSpeedSteer = Math.min(1, this.speed / 9);
        const frictionBudget = Math.sqrt(1 - 0.82 * brake * brake) * (handbrake ? 0.64 : 1);
        const wheelForce = this.steerInput * this.cornerGrip * frictionBudget * lowSpeedSteer * lowSpeedSteer;
        const outwardForce = roadCurv * this.speed * this.speed;
        const slipDamping = handbrake ? 0.95 : 1.48;
        this.latVel += (wheelForce + outwardForce - this.latVel * slipDamping) * clampedDt;
        const lateralLimit = Math.min(16, this.speed * 0.65);
        this.latVel = Math.max(-lateralLimit, Math.min(lateralLimit, this.latVel));
        this.lat += this.latVel * clampedDt;
        const travelAngle = -Math.atan2(this.latVel, Math.max(2, this.speed));
        this.courseAngle += (travelAngle - this.courseAngle) * Math.min(1, 7 * clampedDt);
      } else {
        const centrifugal = roadCurv * this.speed * this.speed * 0.024;
        const steerLatForce = this.steerInput * speedSteerScale * 13.8 * frontBite * spdNorm;
        const latGripDamp = (3.4 + 3.2 * surfaceGrip) * (handbrake ? 0.58 : 1.0);
        const latAcc = (steerLatForce + centrifugal) * (0.55 + 0.45 * surfaceGrip) - this.latVel * latGripDamp;
        this.latVel += latAcc * clampedDt;
        this.latVel = Math.max(-12.5, Math.min(12.5, this.latVel));
        this.lat += this.latVel * clampedDt;
      }

      // Strict Yaw-Rotated OBB Collision Clamp (AC-2: guarantees ZERO clipping into bridge trusses, guardrails, or hillsides at any drift angle!)
      const bodyHeading = this.driftAngle + (race ? this.courseAngle : 0);
      const absDriftObb = Math.abs(bodyHeading);
      const obbHalfLat = .92 * Math.cos(absDriftObb) + .96 * Math.sin(absDriftObb);
      const isBridgeSeg = sp.seg && sp.seg.surfMode === 1;
      const isTunnelSeg = sp.seg && sp.seg.surfMode === 2;
      const wallClearance = track.wallOffset ?? (isBridgeSeg ? (halfWidth + 0.50)
                          : isTunnelSeg ? (halfWidth + 0.56)
                          : (halfWidth + 0.42));
      const maxLat = Math.max(2.0, wallClearance - obbHalfLat - 0.14);
      this.maxLatAllowed = maxLat;
      this.obbHalfLat = obbHalfLat;
      const collided = Math.abs(this.lat) > maxLat;
      if (!race || this.contactSide * this.lat < maxLat - 0.40) this.contactSide = 0;
      if (collided) {
        const pen = Math.abs(this.lat) - maxLat;
        const side = Math.sign(this.lat);
        const normalSpeed = Math.max(0, this.latVel * side);
        this.lat = side * maxLat;
        this.latVel = -side * Math.min(3.0, Math.abs(this.latVel) * 0.35 + pen * 4.0);
        if (race && this.contactSide !== side) {
          this.contactSide = side;
          this.impactCount++;
          this.impactSeverity = Math.min(1, normalSpeed / 8);
          this.impactSpeedLoss = this.speed * (0.14 + 0.51 * this.impactSeverity);
          this.speed -= this.impactSpeedLoss;
          this.suspVel += 0.3 + this.impactSeverity;
          this.wallHitEvent = true;
          this.lostBankPts = Math.round(this.driftBank * this.driftCombo);
        } else if (!race) {
          this.suspVel += 1.2;
          this.speed = Math.max(14.0, this.speed * (1.0 - 0.55 * clampedDt));
        }
        if (!race && (pen > 0.04 || Math.abs(this.latVel) > 1.8)) {
          this.wallHitEvent = true;
          this.lostBankPts = Math.round(this.driftBank * this.driftCombo);
        }
        this.driftCombo = 1.0; this.driftBank = 0; this._driftGrace = 0;
      }
      if (race && this.contactSide) {
        // Drag along the rail keeps costing speed until the driver steers away.
        this.speed = Math.max(0, this.speed - (5 + 0.55 * this.speed) * clampedDt);
      }
      if (collided || this.contactSide) this.cancelDriftRelease('collision');
      else {
        if (firedMini) this.miniCount++;
        this.updateCleanExit(clampedDt, handbrake, roadWetness);
      }

      this.s += this.speed * Math.cos(race ? this.courseAngle : this.driftAngle * 0.65) * clampedDt;

      if (this.s >= this.nextCheckpointS) {
        this.checkpoints++; this.nextCheckpointS += 400.0;
        this.checkpointEvent = true;
        this.checkpointWarned = false;
      }

      const absDrift = Math.abs(this.driftAngle);
      if (absDrift > 0.14 && this.speed > 14.0 && !this.contactSide) {
        const pts = absDrift * this.speed * 5.2 * clampedDt;
        const prevBank = this.driftBank;
        this.driftBank += pts;
        this._driftGrace = 0.45;
        if (prevBank < 450 && this.driftBank >= 450) this.perfectDriftEvent = true;
        this.driftCombo = Math.min(5.0, this.driftCombo + clampedDt * 0.42);
        this.boost = Math.min(100.0, this.boost + absDrift * clampedDt * 18.0);
      } else {
        if (this._driftGrace > 0) {
          this._driftGrace -= clampedDt;
        } else if (this.driftBank >= 35) {
          const banked = Math.round(this.driftBank * this.driftCombo);
          this.driftScore += banked;
          this.lastBankedPts = banked;
          this.driftBank = 0;
        } else {
          this.driftBank = 0;
          this.driftCombo = Math.max(1.0, this.driftCombo - clampedDt * 0.55);
        }
      }

      const spNow = track.sampleAtS(this.s);
      if (!spNow) return;
      const bankY = Math.sin(spNow.bank) * this.lat;
      // True 4-Wheel Exact Road Surface Grounding (ZERO tire sinking into mud/puddles or unintended launching!)
      const halfWB = .572, halfTW = .701;
      const cDrift = Math.cos(bodyHeading), sDrift = Math.sin(bodyHeading);
      const sampleW = (lx, lz) => {
        const ds = lz * cDrift - lx * sDrift;
        const dLat = lx * cDrift + lz * sDrift;
        return track.sampleRoadSurfaceY ? track.sampleRoadSurfaceY(this.s + ds, this.lat + dLat) : (spNow.pos[1] + bankY);
      };
      const yFL = sampleW(-halfTW,  halfWB), yFR = sampleW(halfTW,  halfWB);
      const yRL = sampleW(-halfTW, -halfWB), yRR = sampleW(halfTW, -halfWB);
      const yWheelAvg = 0.25 * (yFL + yFR + yRL + yRR);
      const yCenterRoad = track.sampleRoadSurfaceY ? track.sampleRoadSurfaceY(this.s, this.lat) : (spNow.pos[1] + bankY);
      const groundedY = Math.max(yWheelAvg, yCenterRoad) + 0.022;
      const roadPitch = Math.atan2(((yFL + yFR) - (yRL + yRR)) * 0.5, halfWB * 2.0);
      const roadRoll  = Math.atan2(((yFR + yRR) - (yFL + yRL)) * 0.5, halfTW * 2.0);

      this.pos[0] = spNow.pos[0] + spNow.right[0] * this.lat;
      this.pos[1] = groundedY;
      this.pos[2] = spNow.pos[2] + spNow.right[2] * this.lat;
      this.yaw = spNow.yaw + bodyHeading;
      this.pitch = spNow.pitch * 0.55 + roadPitch * 0.45;
      this.bank  = spNow.bank  * 0.55 + roadRoll  * 0.45;

      // 6. Spring-Damper Body Roll, Weight-Transfer Pitch & 4-Wheel Independent Suspension Jounce
      const targetRoll = Math.max(-0.072, Math.min(0.072, (this.driftAngle * 0.14 + this.latVel * 0.009) * Math.min(1.0, this.speed / 14.0)));
      const rollAcc = 78.0 * (targetRoll - this.bodyRoll) - 11.5 * this.bodyRollVel;
      this.bodyRollVel += rollAcc * clampedDt;
      this.bodyRoll += this.bodyRollVel * clampedDt;
      this.bodyRoll = Math.max(-0.085, Math.min(0.085, this.bodyRoll));

      const targetPitch = Math.max(-0.045, Math.min(0.045, this.weightShift * 0.036 - (this.crestG || 0) * 0.022));
      const pitchAcc = 68.0 * (targetPitch - this.bodyPitch) - 10.5 * this.bodyPitchVel;
      this.bodyPitchVel += pitchAcc * clampedDt;
      this.bodyPitch += this.bodyPitchVel * clampedDt;
      this.bodyPitch = Math.max(-0.055, Math.min(0.055, this.bodyPitch));

      const crestLift = Math.max(-0.025, Math.min(0.055, -(this.crestG || 0) * 0.045));
      const roadBump = crestLift + (Math.sin(this.s * 1.85) * 0.012 + Math.sin(this.s * 4.7 + this.lat * 2.1) * 0.007) * Math.min(1.0, this.speed / 18.0) * (onShoulder ? 1.5 : 1.0);
      const suspAcc = 86.0 * (roadBump - this.suspBounce) - 12.2 * this.suspVel;
      this.suspVel += suspAcc * clampedDt;
      this.suspBounce += this.suspVel * clampedDt;
      this.suspBounce = Math.max(-0.025, Math.min(0.065, this.suspBounce));

      for (let wi = 0; wi < 4; wi++) {
        const phase = wi * 1.65 + (wi >= 2 ? 0.9 : 0.0);
        const wTarget = -crestLift * 0.45 + (Math.sin(this.s * 2.3 + phase) * 0.024 + Math.cos(this.s * 5.8 + phase) * 0.012) * Math.min(1.0, this.speed / 18.0) * (onShoulder ? 1.9 : 1.0);
        const wa = 110.0 * (wTarget - this.wheelJounce[wi]) - 15.0 * this.wheelJounceVel[wi];
        this.wheelJounceVel[wi] += wa * clampedDt;
        this.wheelJounce[wi] += this.wheelJounceVel[wi] * clampedDt;
      }
      this.gradePct = Math.round(Math.tan(this.pitch || 0) * 100);
      this.altitude = this.pos[1];
      this.wheelSpin += (this.speed / 0.375) * clampedDt;

      const rutWave = Math.sin(this.s * 0.22) * 0.5 + 0.5;
      this.inPuddle = (spNow.seg.type === 'water_crossing') ||
        (spNow.seg.puddles !== false && rutWave > 0.44 && Math.abs(this.lat) < halfWidth * 0.68);
      this.puddleIntensity += ((this.inPuddle ? (spNow.seg.type === 'water_crossing' ? 1.0 : 0.72) : 0.22) - this.puddleIntensity) * Math.min(1, clampedDt * 6.0);

      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      this.fwd = [sy, Math.sin(this.pitch), cy];
      this.right = [-cy, 0, sy];
      this.rebuildMatrices?.();
    }

  };
})(typeof window === 'object' ? window : globalThis);
