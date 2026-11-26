import * as THREE from 'three';
import {
  BOT_DIFFICULTY_CONFIGS,
  BOT_NAMES_BLUE,
  BOT_NAMES_FFA,
  BOT_NAMES_RED,
  MEDKIT_HEAL_AMOUNT,
  MELEES,
  MELEE_ORDER,
  WEAPONS,
} from '../constants';
import { BotRig, buildSoldierRig, drawBotBadge } from '../graphics/BotBuilder';
import { TextureBundle } from '../graphics/ProceduralTextures';
import { BotDifficulty, GameMode, MapBuildResult, MeleeId, Team, WeaponId } from '../types';
import { hasLineOfSight, resolveCircleMovement } from './PhysicsUtils';
import { SupplyDropManager } from './SupplyDropManager';
import { VFXManager } from './VFXManager';
import { SoundEngine } from '../audio/SoundEngine';

export type BotAiRole = 'camper' | 'defender' | 'flanker' | 'rusher';

export interface BotAgent {
  id: string;
  name: string;
  team: Team;
  aiRole: BotAiRole;
  rig: BotRig;
  position: THREE.Vector3;
  prevPosition: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  weapon: WeaponId;
  meleeId: MeleeId;
  holdingMelee: boolean;
  meleeSwingTimer: number;
  ammoInMag: number;
  reloadTimer: number;
  targetWaypoint: THREE.Vector3;
  camperSpotTimer: number;
  strafeDir: number;
  strafeTimer: number;
  fireCooldown: number;
  burstRemaining: number;
  burstPauseTimer: number;
  flashTimer: number;
  walkPhase: number;
  walkWeight: number;
  reactionTimer: number;
  takingCoverTimer: number;
  alertTimer: number;
  lastKnownEnemyPos: THREE.Vector3 | null;
  crouchAmount: number;
  crouchTimer: number;
  slideTimer: number;
  slideCooldown: number;
  slideDir: THREE.Vector3;
  stuckTimer: number;
  lastCheckPos: THREE.Vector3;
  deathElapsed: number;
  deathDir: number;
  deathSideRoll: number;
  deathStyle: 'normal' | 'diamond';
}

const _eyePos = new THREE.Vector3();
const _targetEye = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _probeFrom = new THREE.Vector3();
const _probeTo = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _shotEnd = new THREE.Vector3();
const _leadPos = new THREE.Vector3();
const _flankGoal = new THREE.Vector3();

const AI_ROLES: BotAiRole[] = ['rusher', 'flanker', 'defender', 'camper'];

export class BotManager {
  public bots: BotAgent[] = [];
  private cachedHitboxes: THREE.Mesh[] = [];
  private scene: THREE.Scene;
  private textures: TextureBundle;
  private difficulty: BotDifficulty = 'normal';

  constructor(scene: THREE.Scene, textures: TextureBundle) {
    this.scene = scene;
    this.textures = textures;
  }

  public setDifficulty(difficulty: BotDifficulty): void {
    this.difficulty = difficulty;
  }

  public getDifficulty(): BotDifficulty {
    return this.difficulty;
  }

  public spawnMatchBots(
    mode: GameMode,
    map: MapBuildResult,
    difficulty: BotDifficulty = this.difficulty
  ): void {
    this.difficulty = difficulty;
    this.disposeBots();

    const diffCfg = BOT_DIFFICULTY_CONFIGS[this.difficulty];
    const configs: Array<{ id: string; name: string; team: Team; weapon: WeaponId; meleeId: MeleeId }> = [];
    const weapons: WeaponId[] = ['m4a1', 'ak47', 'mp5', 'p90', 'shotgun', 'awp', 'deagle'];
    const isKnifeMode = mode === 'knives';

    if (mode === 'tdm' || mode === 'knives') {
      BOT_NAMES_BLUE.forEach((name, idx) => {
        configs.push({
          id: `blue_${idx}`,
          name,
          team: 'blue',
          weapon: weapons[idx % weapons.length],
          meleeId: MELEE_ORDER[idx % MELEE_ORDER.length],
        });
      });
      BOT_NAMES_RED.forEach((name, idx) => {
        configs.push({
          id: `red_${idx}`,
          name,
          team: 'red',
          weapon: weapons[(idx + 1) % weapons.length],
          meleeId: MELEE_ORDER[(idx + 1) % MELEE_ORDER.length],
        });
      });
    } else {
      BOT_NAMES_FFA.forEach((name, idx) => {
        configs.push({
          id: `ffa_${idx}`,
          name,
          team: 'ffa',
          weapon: weapons[idx % weapons.length],
          meleeId: MELEE_ORDER[idx % MELEE_ORDER.length],
        });
      });
    }

    configs.forEach((cfg, idx) => {
      const rig = buildSoldierRig(cfg.id, cfg.name, cfg.team, this.textures);
      rig.setWeaponMode(isKnifeMode ? 'melee' : 'rifle');

      const pool =
        cfg.team === 'blue'
          ? map.blueSpawns
          : cfg.team === 'red'
            ? map.redSpawns
            : map.ffaSpawns;
      const spawn = pool[idx % pool.length].clone();
      spawn.x += (Math.random() - 0.5) * 1.4;
      spawn.z += (Math.random() - 0.5) * 1.4;
      rig.root.position.copy(spawn);
      this.scene.add(rig.root);

      const aiRole = isKnifeMode ? (idx % 2 === 0 ? 'rusher' : 'flanker') : AI_ROLES[idx % AI_ROLES.length];
      const wp =
        aiRole === 'camper' && map.coverPoints.length > 0
          ? map.coverPoints[idx % map.coverPoints.length].clone()
          : map.waypoints[Math.floor(Math.random() * map.waypoints.length)].clone();

      this.bots.push({
        id: cfg.id,
        name: cfg.name,
        team: cfg.team,
        aiRole,
        rig,
        position: spawn,
        prevPosition: spawn.clone(),
        velocity: new THREE.Vector3(),
        yaw: cfg.team === 'blue' ? -Math.PI / 2 : Math.PI / 2,
        health: 100,
        maxHealth: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        weapon: cfg.weapon,
        meleeId: cfg.meleeId,
        holdingMelee: isKnifeMode,
        meleeSwingTimer: 0,
        ammoInMag: WEAPONS[cfg.weapon].magSize,
        reloadTimer: 0,
        targetWaypoint: wp,
        camperSpotTimer: 0,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 0.9 + Math.random() * 1.4,
        fireCooldown: 0.35 + Math.random() * 0.45,
        burstRemaining: diffCfg.burstMax,
        burstPauseTimer: 0,
        flashTimer: 0,
        walkPhase: Math.random() * 6,
        walkWeight: 0,
        reactionTimer: diffCfg.reactionTime,
        takingCoverTimer: 0,
        alertTimer: 0,
        lastKnownEnemyPos: null,
        crouchAmount: 0,
        crouchTimer: 0,
        slideTimer: 0,
        slideCooldown: 0,
        slideDir: new THREE.Vector3(0, 0, 1),
        stuckTimer: 0,
        lastCheckPos: spawn.clone(),
        deathElapsed: 0,
        deathDir: 1,
        deathSideRoll: 0,
        deathStyle: 'normal',
      });
    });
  }

  public getAllHitboxes(): THREE.Mesh[] {
    this.cachedHitboxes.length = 0;
    for (let i = 0; i < this.bots.length; i++) {
      if (!this.bots[i].alive) continue;
      const hb = this.bots[i].rig.hitboxes;
      for (let k = 0; k < hb.length; k++) {
        this.cachedHitboxes.push(hb[k]);
      }
    }
    return this.cachedHitboxes;
  }

  public findBot(id: string): BotAgent | undefined {
    return this.bots.find((b) => b.id === id);
  }

  public notifyBotDamaged(bot: BotAgent, attackerPos: THREE.Vector3): void {
    if (!bot.alive) return;
    const diffCfg = BOT_DIFFICULTY_CONFIGS[this.difficulty];
    bot.lastKnownEnemyPos = attackerPos.clone();
    bot.alertTimer = diffCfg.memoryDuration;
    bot.camperSpotTimer = 0;
    bot.reactionTimer = Math.min(bot.reactionTimer, diffCfg.reactionTime * 0.5);

    if (
      bot.slideTimer <= 0 &&
      bot.slideCooldown <= 0 &&
      Math.random() < diffCfg.slideChance
    ) {
      this.startTacticalSlide(bot, attackerPos);
    } else if (Math.random() < diffCfg.crouchPeekChance) {
      bot.crouchTimer = 0.8 + Math.random() * 0.7;
    }

    const coverThreshold = bot.aiRole === 'defender' ? 62 : 42;
    if (bot.health < coverThreshold && Math.random() < diffCfg.evadeChance) {
      bot.takingCoverTimer = 1.9 + Math.random() * 0.9;
    }
  }

  public damageBot(
    bot: BotAgent,
    amount: number,
    attackerTeam: Team,
    attackerPos?: THREE.Vector3,
    deathStyle: 'normal' | 'diamond' = 'normal'
  ): { killed: boolean } {
    if (!bot.alive) return { killed: false };
    bot.health = Math.max(0, bot.health - amount);
    drawBotBadge(bot.rig.healthCtx, bot.rig.healthTexture, bot.name, bot.health, bot.team);

    if (bot.health > 0) {
      if (attackerPos) {
        this.notifyBotDamaged(bot, attackerPos);
      } else if (bot.health < 45) {
        bot.takingCoverTimer = 2.1;
      }
    }

    if (bot.health <= 0) {
      bot.alive = false;
      bot.deaths += 1;
      bot.respawnTimer = 3.2;
      bot.deathElapsed = 0;
      bot.deathDir = Math.random() > 0.35 ? -1 : 1;
      bot.deathSideRoll = (Math.random() - 0.5) * 0.55;
      bot.deathStyle = deathStyle;
      bot.rig.healthSprite.visible = false;
      bot.rig.muzzleFlash.visible = false;
      if (deathStyle === 'diamond') {
        bot.rig.bodyGroup.visible = false;
        bot.rig.shadowDisc.visible = false;
      }
      return { killed: true };
    }
    void attackerTeam;
    return { killed: false };
  }

  public update(
    dt: number,
    map: MapBuildResult,
    playerPos: THREE.Vector3,
    playerVelocity: THREE.Vector3,
    playerAlive: boolean,
    playerTeam: Team,
    mode: GameMode,
    playerLoadout: [WeaponId, WeaponId],
    supplyDrops: SupplyDropManager,
    vfx: VFXManager,
    sound: SoundEngine,
    onDamagePlayer: (amount: number, attacker: BotAgent) => void,
    onBotKilledBot: (killer: BotAgent, victim: BotAgent) => void
  ): void {
    const diffCfg = BOT_DIFFICULTY_CONFIGS[this.difficulty];
    const isKnifeMode = mode === 'knives';

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];

      if (bot.flashTimer > 0) {
        bot.flashTimer -= dt;
        if (bot.flashTimer <= 0) bot.rig.muzzleFlash.visible = false;
      }

      if (!bot.alive) {
        bot.deathElapsed += dt;
        if (bot.deathStyle !== 'diamond') {
          const t = Math.min(1, bot.deathElapsed / 0.52);
          const easeOut = 1 - Math.pow(1 - t, 2.6);
          const bounce = t > 0.72 ? Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.08 : 0;

          bot.rig.bodyGroup.rotation.x =
            bot.deathDir * (Math.PI / 2 - 0.06) * easeOut - bounce * bot.deathDir;
          bot.rig.bodyGroup.rotation.z = bot.deathSideRoll * easeOut;
          bot.rig.bodyGroup.position.y = THREE.MathUtils.lerp(0, 0.16, easeOut);
          bot.rig.upperBody.rotation.x = 0.15 * easeOut;
          bot.rig.upperBody.rotation.y = bot.deathSideRoll * 0.4 * easeOut;
          bot.rig.leftLeg.rotation.x = -0.25 * easeOut;
          bot.rig.rightLeg.rotation.x = 0.18 * easeOut;
          bot.rig.leftShin.rotation.x = 0.55 * easeOut;
          bot.rig.rightShin.rotation.x = 0.35 * easeOut;
          bot.rig.leftArm.rotation.x = 0.45 * easeOut;
          bot.rig.leftArm.rotation.z = -0.45 * easeOut;
          bot.rig.rightArm.rotation.x = 0.35 * easeOut;
          bot.rig.rightArm.rotation.z = 0.4 * easeOut;
          bot.rig.shadowDisc.scale.setScalar(1 + easeOut * 0.45);
        }

        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          this.respawnBot(bot, map, playerPos, mode);
        }
        continue;
      }

      bot.prevPosition.copy(bot.position);

      // Timers
      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;
      if (bot.meleeSwingTimer > 0) bot.meleeSwingTimer = Math.max(0, bot.meleeSwingTimer - dt);
      if (bot.takingCoverTimer > 0) bot.takingCoverTimer -= dt;
      if (bot.camperSpotTimer > 0) bot.camperSpotTimer -= dt;
      if (bot.alertTimer > 0) {
        bot.alertTimer -= dt;
        if (bot.alertTimer <= 0) bot.lastKnownEnemyPos = null;
      }
      if (bot.crouchTimer > 0) bot.crouchTimer -= dt;
      if (bot.slideCooldown > 0) bot.slideCooldown -= dt;
      if (bot.burstPauseTimer > 0) {
        bot.burstPauseTimer -= dt;
        if (bot.burstPauseTimer <= 0) {
          bot.burstRemaining = Math.max(1, Math.round(diffCfg.burstMax * (0.65 + Math.random() * 0.5)));
        }
      }

      // Reload handling (gun modes only)
      if (!isKnifeMode) {
        if (bot.reloadTimer > 0) {
          bot.reloadTimer -= dt;
          if (bot.reloadTimer <= 0) {
            bot.ammoInMag = WEAPONS[bot.weapon].magSize;
            bot.burstRemaining = diffCfg.burstMax;
          }
        } else if (bot.ammoInMag <= 0) {
          bot.reloadTimer = WEAPONS[bot.weapon].reloadTime;
          bot.takingCoverTimer = Math.max(bot.takingCoverTimer, WEAPONS[bot.weapon].reloadTime * 0.9);
        }
      } else {
        bot.reloadTimer = 0;
      }

      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeDir *= -1;
        bot.strafeTimer = 0.75 + Math.random() * 1.15;
      }

      // Opportunistic Crate Opening / Ground Loot Pickup
      const nearCrate = supplyDrops.getNearestUnopenedCrate(bot.position, 2.45);
      if (nearCrate) {
        supplyDrops.openCrate(nearCrate, map, mode, playerLoadout, sound);
      }

      const nearLoot = supplyDrops.getNearestLoot(bot.position, 1.85);
      if (nearLoot) {
        let consumed = false;
        if (nearLoot.kind === 'medkit' && bot.health < bot.maxHealth - 4) {
          bot.health = Math.min(bot.maxHealth, bot.health + (nearLoot.healAmount ?? MEDKIT_HEAL_AMOUNT));
          drawBotBadge(bot.rig.healthCtx, bot.rig.healthTexture, bot.name, bot.health, bot.team);
          consumed = true;
        } else if (!isKnifeMode && nearLoot.kind === 'weapon' && nearLoot.weaponId) {
          bot.weapon = nearLoot.weaponId;
          bot.ammoInMag = WEAPONS[bot.weapon].magSize;
          bot.reloadTimer = 0;
          consumed = true;
        } else if (!isKnifeMode && nearLoot.kind === 'ammo') {
          bot.ammoInMag = WEAPONS[bot.weapon].magSize;
          bot.reloadTimer = 0;
          consumed = true;
        }
        if (consumed) {
          supplyDrops.removeLootItem(nearLoot);
          if (bot.position.distanceTo(playerPos) < 18) {
            sound.playLootPickup();
          }
        }
      }

      // 1. Target Acquisition (Vision + Threat Prioritization)
      _eyePos.set(bot.position.x, bot.position.y + 1.52, bot.position.z);

      let bestTargetType: 'player' | 'bot' | null = null;
      let bestTargetBot: BotAgent | null = null;
      let bestScore = Infinity;
      let bestDist = diffCfg.visionRange;

      const playerIsEnemy = mode === 'deathmatch' || playerTeam !== bot.team;
      if (playerAlive && playerIsEnemy) {
        const d = _eyePos.distanceTo(playerPos);
        if (d < diffCfg.visionRange) {
          _targetEye.set(playerPos.x, playerPos.y - 0.14, playerPos.z);
          if (hasLineOfSight(_eyePos, _targetEye, map.colliders)) {
            const score = d * 0.92;
            if (score < bestScore) {
              bestScore = score;
              bestDist = d;
              bestTargetType = 'player';
            }
          }
        }
      }

      for (let j = 0; j < this.bots.length; j++) {
        if (i === j) continue;
        const other = this.bots[j];
        if (!other.alive) continue;
        const isEnemy = mode === 'deathmatch' || other.team !== bot.team;
        if (!isEnemy) continue;
        const d = bot.position.distanceTo(other.position);
        if (d < diffCfg.visionRange) {
          _targetEye.set(other.position.x, other.position.y + 1.38, other.position.z);
          if (hasLineOfSight(_eyePos, _targetEye, map.colliders)) {
            if (d < bestScore) {
              bestScore = d;
              bestDist = d;
              bestTargetType = 'bot';
              bestTargetBot = other;
            }
          }
        }
      }

      // Dynamic Melee Switch: always melee in Knife Fight, OR in close range / reloading up close in gun modes
      const wantsMelee =
        isKnifeMode ||
        (bestTargetType !== null &&
          (bestDist <= 2.35 || (bot.reloadTimer > 0 && bestDist <= 3.3)));

      if (wantsMelee !== bot.holdingMelee) {
        bot.holdingMelee = wantsMelee;
        bot.rig.setWeaponMode(wantsMelee ? 'melee' : 'rifle');
      }

      // Supply Drop Strategic Objective
      const aiObjective = supplyDrops.getBestAiObjective(bot.position, bot.health, isKnifeMode);
      const prioritizeSupplyGoal =
        aiObjective !== null &&
        ((bot.health < 66 && aiObjective.type === 'loot' && aiObjective.item.kind === 'medkit') ||
          bestTargetType === null);

      // 2. Tactical Movement & Combat Decisions
      let moving = false;
      const sliding = bot.slideTimer > 0;
      const wepMoveMult = bot.holdingMelee
        ? MELEES[bot.meleeId].moveSpeedMult
        : WEAPONS[bot.weapon].moveSpeedMult;

      if (sliding) {
        bot.slideTimer -= dt;
        const slideT = Math.max(0, bot.slideTimer / 0.48);
        const slideSpeed = THREE.MathUtils.lerp(4.2, 10.6, slideT * slideT) * diffCfg.moveSpeedMult;
        bot.position.x += bot.slideDir.x * slideSpeed * dt;
        bot.position.z += bot.slideDir.z * slideSpeed * dt;
        moving = false;

        if (bestTargetType !== null) {
          const tx = bestTargetType === 'player' ? playerPos.x : bestTargetBot!.position.x;
          const tz = bestTargetType === 'player' ? playerPos.z : bestTargetBot!.position.z;
          const desiredYaw = Math.atan2(tx - bot.position.x, tz - bot.position.z);
          bot.yaw = lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * diffCfg.turnSpeed));
        }
      } else if (
        bestTargetType !== null &&
        !prioritizeSupplyGoal &&
        (bot.holdingMelee || (bot.takingCoverTimer <= 0 && bot.reloadTimer <= 0))
      ) {
        const targetPos = bestTargetType === 'player' ? playerPos : bestTargetBot!.position;
        const targetVel = bestTargetType === 'player' ? playerVelocity : bestTargetBot!.velocity;

        bot.lastKnownEnemyPos = targetPos.clone();
        bot.alertTimer = diffCfg.memoryDuration;
        bot.camperSpotTimer = 0;

        if (bot.holdingMelee) {
          // MELEE / KNIFE-TO-KNIFE ENGAGEMENT
          const meleeCfg = MELEES[bot.meleeId];
          const desiredYaw = Math.atan2(
            targetPos.x - bot.position.x,
            targetPos.z - bot.position.z
          );
          bot.yaw = lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * (diffCfg.turnSpeed * 1.15)));

          _moveDir.set(Math.sin(bot.yaw), 0, Math.cos(bot.yaw));
          const rightX = Math.cos(bot.yaw);
          const rightZ = -Math.sin(bot.yaw);
          const weave = bestDist > 2.6 ? 0.42 : 0.2;
          let moveX = _moveDir.x + rightX * bot.strafeDir * weave;
          let moveZ = _moveDir.z + rightZ * bot.strafeDir * weave;
          const mLen = Math.hypot(moveX, moveZ) || 1;
          moveX /= mLen;
          moveZ /= mLen;

          if (bestDist > meleeCfg.reach * 0.72) {
            const steered = this.steerAroundObstacles(bot.position, moveX, moveZ, map.colliders);
            const rushSpeed = 5.15 * wepMoveMult * diffCfg.moveSpeedMult;
            bot.position.x += steered.x * rushSpeed * dt;
            bot.position.z += steered.z * rushSpeed * dt;
            moving = true;
          }

          if (
            bestDist > 4.0 &&
            bestDist < 10.5 &&
            bot.slideCooldown <= 0 &&
            Math.random() < diffCfg.slideChance * dt * 0.55
          ) {
            this.startTacticalSlide(bot, targetPos);
          }

          bot.reactionTimer -= dt;
          if (
            bestDist <= meleeCfg.reach + 0.12 &&
            bot.fireCooldown <= 0 &&
            bot.reactionTimer <= 0
          ) {
            bot.meleeSwingTimer = 0.34;
            bot.fireCooldown = meleeCfg.cooldown * 1.15;

            const distToPlayer = bot.position.distanceTo(playerPos);
            if (distToPlayer < 22) {
              sound.playMeleeSwing(bot.meleeId, false);
            }

            if (bestDist <= meleeCfg.reach + 0.08) {
              const meleeDmg = Math.max(
                18,
                Math.round(meleeCfg.damage * (0.48 + diffCfg.hitAccuracyMult * 0.24))
              );
              if (bestTargetType === 'player') {
                onDamagePlayer(meleeDmg, bot);
              } else if (bestTargetBot) {
                const res = this.damageBot(bestTargetBot, meleeDmg, bot.team, bot.position);
                if (distToPlayer < 22) {
                  sound.playMeleeHit(bot.meleeId, 'flesh');
                }
                if (res.killed) {
                  bot.kills += 1;
                  sound.playDeathGroan(bestTargetBot.position.distanceTo(playerPos));
                  onBotKilledBot(bot, bestTargetBot);
                }
              }
            }
          }
        } else {
          // FIREARM ENGAGEMENT WITH ROLE STRATEGY
          const leadTime = (bestDist / 52) * diffCfg.leadTarget;
          _leadPos.set(
            targetPos.x + targetVel.x * leadTime,
            targetPos.y,
            targetPos.z + targetVel.z * leadTime
          );

          const desiredYaw = Math.atan2(
            _leadPos.x - bot.position.x,
            _leadPos.z - bot.position.z
          );
          bot.yaw = lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * diffCfg.turnSpeed));

          const baseWeaponDist =
            bot.weapon === 'awp'
              ? 22
              : bot.weapon === 'shotgun'
                ? 6.2
                : bot.weapon === 'mp5' || bot.weapon === 'p90'
                  ? 8.0
                  : bot.weapon === 'deagle'
                    ? 11.5
                    : 13.5;

          const roleDistMult =
            bot.aiRole === 'camper' ? 1.25 : bot.aiRole === 'rusher' ? 0.72 : 1.0;
          const desiredDist = baseWeaponDist * roleDistMult;

          _moveDir.set(Math.sin(bot.yaw), 0, Math.cos(bot.yaw));
          const rightX = Math.cos(bot.yaw);
          const rightZ = -Math.sin(bot.yaw);

          const forwardWeight =
            bestDist > desiredDist + 3.2
              ? 0.68
              : bestDist < desiredDist - 2.8
                ? -0.52
                : bot.aiRole === 'camper'
                  ? 0
                  : 0.08;
          const strafeWeight = bot.aiRole === 'camper' ? 0.42 : 0.85;
          let moveX = _moveDir.x * forwardWeight + rightX * bot.strafeDir * strafeWeight;
          let moveZ = _moveDir.z * forwardWeight + rightZ * bot.strafeDir * strafeWeight;
          const moveLen = Math.hypot(moveX, moveZ) || 1;
          moveX /= moveLen;
          moveZ /= moveLen;

          const steered = this.steerAroundObstacles(bot.position, moveX, moveZ, map.colliders);
          const combatSpeed =
            (bot.crouchTimer > 0 ? 2.6 : 4.15) * wepMoveMult * diffCfg.moveSpeedMult;
          bot.position.x += steered.x * combatSpeed * dt;
          bot.position.z += steered.z * combatSpeed * dt;
          moving = true;

          // Role-based Crouch Peeking & Aggressive Rush Slide
          const crouchProb =
            bot.aiRole === 'camper' ? diffCfg.crouchPeekChance * 1.4 : diffCfg.crouchPeekChance;
          if (bot.crouchTimer <= 0 && Math.random() < crouchProb * dt * 0.65) {
            bot.crouchTimer = 0.8 + Math.random() * 0.75;
          }
          const isRushGun =
            bot.aiRole === 'rusher' ||
            bot.weapon === 'mp5' ||
            bot.weapon === 'p90' ||
            bot.weapon === 'shotgun';
          if (
            isRushGun &&
            bestDist > 6.5 &&
            bestDist < 16 &&
            bot.slideCooldown <= 0 &&
            Math.random() < diffCfg.slideChance * dt * 0.45
          ) {
            this.startTacticalSlide(bot, targetPos);
          }

          // Burst Fire Execution
          bot.reactionTimer -= dt;
          if (
            bot.fireCooldown <= 0 &&
            bot.reactionTimer <= 0 &&
            bot.burstPauseTimer <= 0 &&
            bot.ammoInMag > 0
          ) {
            const interval =
              bot.weapon === 'awp'
                ? 1.48
                : bot.weapon === 'shotgun'
                  ? 0.92
                  : bot.weapon === 'deagle'
                    ? 0.46
                    : bot.weapon === 'p90'
                      ? 0.1
                      : bot.weapon === 'mp5'
                        ? 0.12
                        : bot.weapon === 'ak47'
                          ? 0.22
                          : 0.19;
            bot.fireCooldown = interval + Math.random() * 0.08;
            bot.ammoInMag -= 1;
            bot.burstRemaining -= 1;
            if (
              bot.burstRemaining <= 0 &&
              bot.weapon !== 'awp' &&
              bot.weapon !== 'shotgun' &&
              bot.weapon !== 'deagle'
            ) {
              bot.burstPauseTimer = 0.26 + (1 - diffCfg.hitAccuracyMult * 0.4) * 0.25;
            }

            bot.rig.muzzleFlash.visible = true;
            bot.flashTimer = 0.05;
            bot.rig.muzzleAnchor.getWorldPosition(_muzzleWorld);

            const targetY =
              bestTargetType === 'player'
                ? playerPos.y - 0.18
                : bestTargetBot!.position.y +
                  (bestTargetBot!.slideTimer > 0
                    ? 0.65
                    : bestTargetBot!.crouchAmount > 0.4
                      ? 0.95
                      : 1.32);

            const distFactor = Math.max(0.22, 1 - bestDist / (diffCfg.visionRange + 8));
            const spread = ((1 - distFactor) * 1.15 + 0.14) * diffCfg.aimSpreadMult;

            _shotEnd.set(
              _leadPos.x + (Math.random() - 0.5) * spread,
              targetY + (Math.random() - 0.5) * spread,
              _leadPos.z + (Math.random() - 0.5) * spread
            );
            vfx.spawnTracer(_muzzleWorld, _shotEnd, true);

            const distToPlayer = bot.position.distanceTo(playerPos);
            if (distToPlayer < 36) {
              vfx.spawnMuzzleFlash(
                _muzzleWorld,
                _shotEnd.clone().sub(_muzzleWorld).normalize()
              );
            }
            sound.playBotShot(bot.weapon, distToPlayer);

            const baseHit =
              bot.weapon === 'awp'
                ? 0.36
                : bot.weapon === 'shotgun'
                  ? bestDist < 13
                    ? 0.42
                    : 0.1
                  : bot.weapon === 'deagle'
                    ? 0.3
                    : bot.weapon === 'ak47'
                      ? 0.3
                      : bot.weapon === 'm4a1'
                        ? 0.32
                        : 0.28;
            const hitChance = Math.min(0.82, baseHit * distFactor * diffCfg.hitAccuracyMult);
            if (Math.random() < hitChance) {
              const dmg =
                bot.weapon === 'awp'
                  ? 32
                  : bot.weapon === 'shotgun'
                    ? bestDist < 11
                      ? 22
                      : 8
                    : bot.weapon === 'deagle'
                      ? 18
                      : bot.weapon === 'ak47'
                        ? 13
                        : bot.weapon === 'm4a1'
                          ? 11
                          : 8;
              if (bestTargetType === 'player') {
                onDamagePlayer(dmg, bot);
              } else if (bestTargetBot) {
                const res = this.damageBot(bestTargetBot, dmg, bot.team, bot.position);
                if (res.killed) {
                  bot.kills += 1;
                  sound.playDeathGroan(bestTargetBot.position.distanceTo(playerPos));
                  onBotKilledBot(bot, bestTargetBot);
                }
              }
            }
          }
        }
      } else {
        bot.reactionTimer = diffCfg.reactionTime;

        // Strategic Navigation Priority:
        // 1) Critical Supply/Medkit  2) Seek Cover  3) Flank/Hunt Last Known Enemy  4) Role Patrol/Camp
        let goal: THREE.Vector3;
        if (aiObjective) {
          goal = aiObjective.position;
        } else if (bot.takingCoverTimer > 0 && map.coverPoints.length > 0) {
          goal = this.nearestCoverAwayFromThreat(
            bot.position,
            map.coverPoints,
            bot.lastKnownEnemyPos ?? playerPos
          );
        } else if (bot.alertTimer > 0 && bot.lastKnownEnemyPos) {
          if (bot.aiRole === 'flanker') {
            const toDx = bot.lastKnownEnemyPos.x - bot.position.x;
            const toDz = bot.lastKnownEnemyPos.z - bot.position.z;
            const toLen = Math.hypot(toDx, toDz) || 1;
            const px = (-toDz / toLen) * bot.strafeDir * 6.5;
            const pz = (toDx / toLen) * bot.strafeDir * 6.5;
            _flankGoal.set(
              THREE.MathUtils.clamp(
                bot.lastKnownEnemyPos.x + px,
                map.worldBounds.minX + 2,
                map.worldBounds.maxX - 2
              ),
              bot.lastKnownEnemyPos.y,
              THREE.MathUtils.clamp(
                bot.lastKnownEnemyPos.z + pz,
                map.worldBounds.minZ + 2,
                map.worldBounds.maxZ - 2
              )
            );
            goal = _flankGoal;
          } else {
            goal = bot.lastKnownEnemyPos;
          }
        } else {
          goal = bot.targetWaypoint;
        }

        const dx = goal.x - bot.position.x;
        const dz = goal.z - bot.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 1.35) {
          if (aiObjective) {
            // Wait slightly or snap in position for pickup next tick
            moving = false;
          } else if (bot.aiRole === 'camper' && bot.camperSpotTimer <= 0 && Math.random() < 0.7) {
            // Camper pauses briefly at tactical cover holding an angle!
            bot.camperSpotTimer = 2.4 + Math.random() * 2.2;
            bot.crouchTimer = Math.max(bot.crouchTimer, 2.0);
          } else if (bot.camperSpotTimer > 0) {
            moving = false;
            bot.yaw += Math.sin(performance.now() * 0.0012 + i) * dt * 0.45;
          } else {
            if (bot.alertTimer > 0 && bot.lastKnownEnemyPos && goal === bot.lastKnownEnemyPos) {
              bot.alertTimer = 0;
              bot.lastKnownEnemyPos = null;
            }
            bot.targetWaypoint = this.pickSmartWaypoint(bot, map);
          }
        } else {
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const steered = this.steerAroundObstacles(bot.position, dirX, dirZ, map.colliders);
          const desiredYaw = Math.atan2(steered.x, steered.z);
          bot.yaw = lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * (diffCfg.turnSpeed * 0.78)));

          const baseSpeed =
            bot.takingCoverTimer > 0
              ? 5.6
              : aiObjective
                ? 5.2
                : bot.alertTimer > 0
                  ? 5.0
                  : 4.4;
          const speed = baseSpeed * wepMoveMult * diffCfg.moveSpeedMult;
          bot.position.x += steered.x * speed * dt;
          bot.position.z += steered.z * speed * dt;
          moving = true;
        }

        // Anti-stuck detector
        bot.stuckTimer += dt;
        if (bot.stuckTimer >= 0.85) {
          const movedSq = bot.position.distanceToSquared(bot.lastCheckPos);
          if (movedSq < 0.25 && moving) {
            bot.targetWaypoint = this.pickSmartWaypoint(bot, map);
            bot.alertTimer = 0;
            bot.lastKnownEnemyPos = null;
            bot.strafeDir *= -1;
          }
          bot.lastCheckPos.copy(bot.position);
          bot.stuckTimer = 0;
        }
      }

      // Collision & ground height
      const bodyH = sliding ? 1.05 : bot.crouchTimer > 0 ? 1.32 : 1.8;
      const { groundY } = resolveCircleMovement(
        bot.position,
        0.45,
        bodyH,
        map.colliders,
        map.worldBounds
      );
      bot.position.y = groundY;

      // Update smoothed velocity for predictive leading by other bots
      if (dt > 0.001) {
        const vx = (bot.position.x - bot.prevPosition.x) / dt;
        const vz = (bot.position.z - bot.prevPosition.z) / dt;
        bot.velocity.x = THREE.MathUtils.damp(bot.velocity.x, vx, 10, dt);
        bot.velocity.z = THREE.MathUtils.damp(bot.velocity.z, vz, 10, dt);
      }

      // Apply transform & articulated soldier animations (Walk, Crouch-Peek, Slide, Melee Swing!)
      bot.rig.root.position.copy(bot.position);
      bot.rig.root.rotation.y = bot.yaw;

      if ((mode === 'tdm' || mode === 'knives') && bot.team === playerTeam) {
        bot.rig.healthSprite.visible = true;
      } else {
        bot.rig.healthSprite.visible = bot.position.distanceTo(playerPos) < 58;
      }

      const targetCrouch = bot.crouchTimer > 0 && !sliding ? 1 : 0;
      bot.crouchAmount = THREE.MathUtils.damp(bot.crouchAmount, targetCrouch, 12, dt);

      const speedScale =
        bot.takingCoverTimer > 0 ? 1.25 : bestTargetType !== null ? 0.94 : 1.06;
      bot.walkWeight = THREE.MathUtils.damp(bot.walkWeight, moving && !sliding ? 1 : 0, 12, dt);

      const meleeSwingAmt =
        bot.meleeSwingTimer > 0 ? Math.sin((bot.meleeSwingTimer / 0.34) * Math.PI) : 0;

      if (sliding) {
        bot.rig.bodyGroup.position.y = -0.36;
        bot.rig.bodyGroup.rotation.x = -0.52;
        bot.rig.bodyGroup.rotation.z = 0.14 * bot.strafeDir;
        bot.rig.upperBody.rotation.x = 0.28;
        bot.rig.upperBody.rotation.y = 0;
        bot.rig.leftLeg.rotation.x = -0.85;
        bot.rig.leftShin.rotation.x = 0.15;
        bot.rig.rightLeg.rotation.x = -0.25;
        bot.rig.rightShin.rotation.x = 1.25;
        bot.rig.leftArm.rotation.x = -0.15;
        bot.rig.rightArm.rotation.x = 0.05 - meleeSwingAmt * 1.3;
      } else if (bot.walkWeight > 0.01) {
        bot.walkPhase += dt * 10.2 * speedScale;
        const w = bot.walkWeight;
        const cAmt = bot.crouchAmount;
        const s = Math.sin(bot.walkPhase);
        const c = Math.cos(bot.walkPhase);

        bot.rig.leftLeg.rotation.x = s * 0.68 * w - cAmt * 0.55;
        bot.rig.rightLeg.rotation.x = -s * 0.68 * w - cAmt * 0.55;
        bot.rig.leftShin.rotation.x = Math.max(0.05, -s * 0.85 + 0.25) * w + cAmt * 0.9;
        bot.rig.rightShin.rotation.x = Math.max(0.05, s * 0.85 + 0.25) * w + cAmt * 0.9;

        bot.rig.bodyGroup.position.y = Math.abs(c) * 0.065 * w - cAmt * 0.28;
        bot.rig.bodyGroup.rotation.x = 0;
        bot.rig.bodyGroup.rotation.z = s * 0.035 * w;
        bot.rig.upperBody.rotation.x =
          (bot.takingCoverTimer > 0 ? 0.14 : 0.07) * w + cAmt * 0.16 + meleeSwingAmt * 0.22;
        bot.rig.upperBody.rotation.y = -s * 0.11 * w - meleeSwingAmt * 0.45;
        bot.rig.headGroup.rotation.y = s * 0.07 * w;

        bot.rig.leftArm.rotation.x = -s * 0.22 * w;
        bot.rig.rightArm.rotation.x =
          c * 0.06 * w + (bot.reloadTimer > 0 ? 0.35 : 0) - meleeSwingAmt * 1.45;
        bot.rig.rightArm.rotation.y = s * 0.05 * w + meleeSwingAmt * 0.65;
      } else {
        const cAmt = bot.crouchAmount;
        bot.rig.leftLeg.rotation.x = -cAmt * 0.55;
        bot.rig.rightLeg.rotation.x = -cAmt * 0.55;
        bot.rig.leftShin.rotation.x = cAmt * 0.9;
        bot.rig.rightShin.rotation.x = cAmt * 0.9;
        bot.rig.bodyGroup.position.y = -cAmt * 0.28;
        bot.rig.bodyGroup.rotation.set(0, 0, 0);
        bot.rig.upperBody.rotation.x = cAmt * 0.18 + meleeSwingAmt * 0.22;
        bot.rig.upperBody.rotation.y = -meleeSwingAmt * 0.45;
        bot.rig.headGroup.rotation.y = 0;
        bot.rig.leftArm.rotation.x = 0;
        bot.rig.rightArm.rotation.x = (bot.reloadTimer > 0 ? 0.38 : 0) - meleeSwingAmt * 1.45;
        bot.rig.rightArm.rotation.y = meleeSwingAmt * 0.65;
      }
    }
  }

  private startTacticalSlide(bot: BotAgent, threatPos: THREE.Vector3): void {
    const toThreatX = threatPos.x - bot.position.x;
    const toThreatZ = threatPos.z - bot.position.z;
    const len = Math.hypot(toThreatX, toThreatZ) || 1;
    const perpX = -toThreatZ / len;
    const perpZ = toThreatX / len;
    const dirSign = bot.strafeDir;
    const rushBias =
      bot.holdingMelee || bot.weapon === 'mp5' || bot.weapon === 'p90' || bot.weapon === 'shotgun'
        ? 0.45
        : -0.15;
    bot.slideDir
      .set(perpX * dirSign + (toThreatX / len) * rushBias, 0, perpZ * dirSign + (toThreatZ / len) * rushBias)
      .normalize();
    bot.slideTimer = 0.48;
    bot.slideCooldown = 2.8 + Math.random() * 1.4;
    bot.crouchTimer = 0;
  }

  private steerAroundObstacles(
    pos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    colliders: MapBuildResult['colliders']
  ): { x: number; z: number } {
    const probeDist = 2.2;
    _probeFrom.set(pos.x, pos.y + 0.92, pos.z);
    _probeTo.set(pos.x + dirX * probeDist, pos.y + 0.92, pos.z + dirZ * probeDist);

    if (hasLineOfSight(_probeFrom, _probeTo, colliders)) {
      return { x: dirX, z: dirZ };
    }

    const angles = [0.74, -0.74, 1.38, -1.38];
    for (const ang of angles) {
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const rx = dirX * c - dirZ * s;
      const rz = dirX * s + dirZ * c;
      _probeTo.set(pos.x + rx * probeDist, pos.y + 0.92, pos.z + rz * probeDist);
      if (hasLineOfSight(_probeFrom, _probeTo, colliders)) {
        return { x: rx, z: rz };
      }
    }

    return { x: -dirZ, z: dirX };
  }

  private pickSmartWaypoint(bot: BotAgent, map: MapBuildResult): THREE.Vector3 {
    if (bot.aiRole === 'camper' && map.coverPoints.length > 0 && Math.random() < 0.72) {
      const coverCands = map.coverPoints.filter(
        (cp) => cp.distanceToSquared(bot.position) > 6
      );
      if (coverCands.length > 0) {
        return coverCands[Math.floor(Math.random() * coverCands.length)].clone();
      }
    }
    const candidates = map.waypoints.filter(
      (wp) => wp.distanceToSquared(bot.position) > 9
    );
    const pool = candidates.length > 0 ? candidates : map.waypoints;
    return pool[Math.floor(Math.random() * pool.length)].clone();
  }

  private nearestCoverAwayFromThreat(
    from: THREE.Vector3,
    coverPoints: THREE.Vector3[],
    threatPos: THREE.Vector3
  ): THREE.Vector3 {
    let best = coverPoints[0];
    let bestScore = Infinity;
    for (let i = 0; i < coverPoints.length; i++) {
      const c = coverPoints[i];
      const distToSelf = from.distanceTo(c);
      const distToThreat = threatPos.distanceTo(c);
      const score = distToSelf - distToThreat * 0.45;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private respawnBot(
    bot: BotAgent,
    map: MapBuildResult,
    playerPos: THREE.Vector3,
    mode: GameMode
  ): void {
    const pool =
      bot.team === 'blue'
        ? map.blueSpawns
        : bot.team === 'red'
          ? map.redSpawns
          : map.ffaSpawns;
    let chosen = pool[0];
    let bestDist = -1;
    for (const s of pool) {
      const d = s.distanceToSquared(playerPos);
      if (d > bestDist) {
        bestDist = d;
        chosen = s;
      }
    }
    bot.position.copy(chosen);
    bot.position.x += (Math.random() - 0.5) * 1.2;
    bot.position.z += (Math.random() - 0.5) * 1.2;
    bot.prevPosition.copy(bot.position);
    bot.velocity.set(0, 0, 0);
    bot.lastCheckPos.copy(bot.position);
    bot.health = bot.maxHealth;
    bot.ammoInMag = WEAPONS[bot.weapon].magSize;
    bot.reloadTimer = 0;
    bot.holdingMelee = mode === 'knives';
    bot.meleeSwingTimer = 0;
    bot.rig.setWeaponMode(bot.holdingMelee ? 'melee' : 'rifle');
    bot.alive = true;
    bot.takingCoverTimer = 0;
    bot.camperSpotTimer = 0;
    bot.alertTimer = 0;
    bot.lastKnownEnemyPos = null;
    bot.crouchAmount = 0;
    bot.crouchTimer = 0;
    bot.slideTimer = 0;
    bot.slideCooldown = 0;
    bot.stuckTimer = 0;
    bot.deathElapsed = 0;
    bot.deathStyle = 'normal';
    bot.walkWeight = 0;
    bot.rig.root.position.copy(bot.position);
    bot.rig.root.visible = true;
    bot.rig.bodyGroup.visible = true;
    bot.rig.shadowDisc.visible = true;
    bot.rig.bodyGroup.position.set(0, 0, 0);
    bot.rig.bodyGroup.rotation.set(0, 0, 0);
    bot.rig.upperBody.rotation.set(0, 0, 0);
    bot.rig.headGroup.rotation.set(0, 0, 0);
    bot.rig.leftLeg.rotation.set(0, 0, 0);
    bot.rig.rightLeg.rotation.set(0, 0, 0);
    bot.rig.leftShin.rotation.set(0, 0, 0);
    bot.rig.rightShin.rotation.set(0, 0, 0);
    bot.rig.leftArm.rotation.set(0, 0, 0);
    bot.rig.rightArm.rotation.set(0, 0, 0);
    bot.rig.shadowDisc.scale.setScalar(1);
    drawBotBadge(bot.rig.healthCtx, bot.rig.healthTexture, bot.name, 100, bot.team);
  }

  public disposeBots(): void {
    for (const b of this.bots) {
      this.scene.remove(b.rig.root);
      b.rig.dispose();
    }
    this.bots = [];
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
