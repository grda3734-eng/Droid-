import {
  BOT_DIFFICULTY_CONFIGS,
  BOT_DIFFICULTY_ORDER,
  DEFAULT_HUD_LAYOUT,
  FPS_OPTIONS,
  GAME_MODES,
  GAME_MODE_ORDER,
  GRAPHICS_PRESETS,
  HUD_CONTROL_LABELS,
  MAPS,
  MAP_ORDER,
  MEDKIT_HEAL_AMOUNT,
  MELEES,
  MELEE_ORDER,
  SKINS,
  SKIN_ORDER,
  WEAPONS,
  WEAPON_ORDER,
} from '../constants';
import { GameEngine } from '../game/GameEngine';
import {
  BotDifficulty,
  GameMode,
  GamePhase,
  GraphicsQuality,
  HudControlId,
  HudLayoutConfig,
  HudSnapshot,
  MapId,
  MeleeId,
  SkinId,
  TargetFps,
  WeaponId,
} from '../types';

function weaponSvg(id: WeaponId): string {
  if (id === 'awp') {
    return `<svg viewBox="0 0 120 36" class="weapon-svg" fill="currentColor"><path d="M4 20h14l4-4h26l3-5h22l2 4h38v4H76l-3 3H58l-4 7H44l3-7H30l-5 8H10l3-6H4z"/><rect x="38" y="5" width="32" height="5" rx="2"/><rect x="52" y="21" width="10" height="9" rx="1"/></svg>`;
  }
  if (id === 'ak47') {
    return `<svg viewBox="0 0 112 36" class="weapon-svg" fill="currentColor"><path d="M6 17l16-3h32l4-3h18v3h30v4H74l-3 3H56l-3 11-7-1 3-10H36l-4 7-16 3-3-3 5-5H6z"/><path d="M51 20c2 5 6 10 10 13l-6 2c-5-4-8-9-10-15z"/></svg>`;
  }
  if (id === 'ak47_mythic') {
    return `<svg viewBox="0 0 116 36" class="weapon-svg" fill="currentColor"><path d="M5 17l15-4h30l6-4h22l4 3h28l-4 4 5 2H74l-4 3H56l-3 11-7-1 3-10H35l-4 7-15 3-4-4 5-5H5z"/><path d="M52 20l10 14-7 2-9-15z" fill="#e879f9"/><path d="M35 12h40l-4-3H39z" fill="#38bdf8"/></svg>`;
  }
  if (id === 'mp5') {
    return `<svg viewBox="0 0 100 36" class="weapon-svg" fill="currentColor"><path d="M10 14h16l3-3h32l2 3h26v5H64l-3 3H48l-4 10h-8l3-10H26l-4 7H10l3-7H6v-5z"/><rect x="38" y="6" width="16" height="5" rx="1.5"/></svg>`;
  }
  if (id === 'p90') {
    return `<svg viewBox="0 0 98 36" class="weapon-svg" fill="currentColor"><path d="M12 14h62c5 0 9 3 9 7v4H66l-5 8h-8l3-8H32l-4 8H16l-4-9V14z"/><rect x="26" y="10" width="38" height="3.5" rx="1"/><rect x="34" y="4" width="14" height="5" rx="1.5"/></svg>`;
  }
  if (id === 'shotgun') {
    return `<svg viewBox="0 0 118 36" class="weapon-svg" fill="currentColor"><path d="M4 21l18-5h28l4-3h54v3.5H56v3H42l-6 9H24l4-7-14 4-4-2.5z"/><rect x="58" y="17" width="26" height="4.5" rx="1.5"/></svg>`;
  }
  if (id === 'deagle') {
    return `<svg viewBox="0 0 76 36" class="weapon-svg" fill="currentColor"><path d="M14 9h46v7H34l-3 3-3 12H16l5-14H14V9z"/><rect x="22" y="6" width="24" height="2.5" rx="1"/></svg>`;
  }
  return `<svg viewBox="0 0 110 36" class="weapon-svg" fill="currentColor"><path d="M6 16h16l3-4h34l3-4h14v4h28v4H76l-3 3H56l-5 11h-8l4-11H32l-4 8H14l3-7H6z"/><rect x="36" y="5" width="18" height="6" rx="1.5"/><path d="M47 21l5 12h7l-4-12z"/></svg>`;
}

function meleeSvg(id: MeleeId): string {
  if (id === 'wrench') {
    return `<svg viewBox="0 0 96 36" class="weapon-svg" fill="currentColor"><path d="M12 14h48c3-5 9-8 16-7 5 .7 9 3.6 11 7.2l-10 3.2v4.6l10 3.2c-2 3.8-6.4 6.5-11.5 6.8-6.8.4-12.5-2.8-15.5-8H12a4.5 4.5 0 0 1 0-10z"/><circle cx="16" cy="19" r="2.2" fill="#0f172a"/></svg>`;
  }
  if (id === 'katana') {
    return `<svg viewBox="0 0 124 36" class="weapon-svg" fill="currentColor"><path d="M6 21l24-2 2 4-24 2z"/><rect x="30" y="12" width="4" height="16" rx="1"/><path d="M34 19c26-1 54-5 82-12l2 2c-22 10-52 15-84 15z"/></svg>`;
  }
  return `<svg viewBox="0 0 96 36" class="weapon-svg" fill="currentColor"><path d="M10 16h24v6H10a2.5 2.5 0 0 1 0-6z"/><rect x="34" y="11" width="4" height="16" rx="1"/><path d="M38 15h34l14 4.2-14 3.8H38z"/></svg>`;
}

function medkitSvg(): string {
  return `<svg viewBox="0 0 48 36" class="weapon-svg" fill="currentColor"><rect x="6" y="8" width="36" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M17 8V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M21 13h6v4h4v6h-4v4h-6v-4h-4v-6h4z" fill="#ef4444"/></svg>`;
}

export class UIManager {
  private root: HTMLElement;
  private engine: GameEngine;

  private lobbyEl!: HTMLElement;
  private loadoutEl!: HTMLElement;
  private mapModalEl!: HTMLElement;
  private modeModalEl!: HTMLElement;
  private hudEl!: HTMLElement;
  private pauseEl!: HTMLElement;
  private settingsEl!: HTMLElement;
  private gameoverEl!: HTMLElement;
  private scoreboardEl!: HTMLElement;
  private touchEl!: HTMLElement;

  private radarCanvas!: HTMLCanvasElement;
  private radarCtx!: CanvasRenderingContext2D;

  // Dynamic HUD nodes
  private timerEl!: HTMLElement;
  private fpsBadgeEl!: HTMLElement;
  private blueScoreEl!: HTMLElement;
  private redScoreEl!: HTMLElement;
  private blueBarEl!: HTMLElement;
  private redBarEl!: HTMLElement;
  private targetTextEl!: HTMLElement;
  private killFeedEl!: HTMLElement;
  private ammoMagEl!: HTMLElement;
  private ammoResEl!: HTMLElement;
  private reloadBarWrap!: HTMLElement;
  private reloadBarFill!: HTMLElement;
  private hpTextEl!: HTMLElement;
  private hpBarFill!: HTMLElement;
  private crosshairEl!: HTMLElement;
  private scopeOverlayEl!: HTMLElement;
  private scopeRingEl!: HTMLElement;
  private hitmarkerEl!: HTMLElement;
  private damageFlashEl!: HTMLElement;
  private calloutEl!: HTMLElement;
  private respawnOverlayEl!: HTMLElement;
  private respawnTimeEl!: HTMLElement;
  private lockPromptEl!: HTMLElement;
  private muteBtnHud!: HTMLElement;
  private muteBtnLobby!: HTMLElement;
  private touchAdsBtn!: HTMLElement;
  private touchSlideBtn!: HTMLElement;
  private touchFireLabelEl!: HTMLElement;
  private hudHealBtn!: HTMLElement;
  private hudHealLabelEl!: HTMLElement;
  private hudHealProgressEl!: HTMLElement;
  private hudInteractBtn!: HTMLElement;
  private hudInteractTextEl!: HTMLElement;
  private hudMedkitSlotBtn: HTMLElement | null = null;
  private hudMedkitCountEl: HTMLElement | null = null;
  private autoAdsToggleBtn!: HTMLElement;
  private layoutEditorEl!: HTMLElement;
  private layoutStageEl!: HTMLElement;
  private layoutScaleSlider!: HTMLInputElement;
  private layoutScaleValEl!: HTMLElement;
  private layoutSelectedLabelEl!: HTMLElement;
  private draftLayout: HudLayoutConfig = UIManager.cloneLayout(DEFAULT_HUD_LAYOUT);
  private selectedEditorControl: HudControlId = 'fire';

  private hitmarkerTimer = 0;
  private calloutTimer = 0;
  private damageFlashTimer = 0;
  private touchEnabled = false;
  private lastHud: HudSnapshot | null = null;
  private lastKillFeedKey = '';
  private clearTouchState: (() => void) | null = null;

  private static cloneLayout(layout: HudLayoutConfig): HudLayoutConfig {
    return {
      stick: { ...layout.stick },
      fire: { ...layout.fire },
      ads: { ...layout.ads },
      jump: { ...layout.jump },
      crouch: { ...layout.crouch },
      reload: { ...layout.reload },
      heal: { ...layout.heal },
      interact: { ...layout.interact },
      slots: { ...layout.slots },
    };
  }

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.touchEnabled =
      'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;

    this.buildDOM();
    this.syncLobbySelection();
    this.syncMuteButtons();
    this.applyHudLayout(this.engine.getHudLayout());
    this.bindTouchControls();
    this.startUiTimers();
  }

  private buildDOM(): void {
    this.root.innerHTML = `
      <!-- MAIN LOBBY SCREEN (CENTER OPERATOR + CLEAN NAVIGATION) -->
      <div id="lobby-screen" class="screen lobby-screen">
        <header class="lobby-header">
          <div class="brand-lockup">
            <div class="brand-badge">
              <svg viewBox="0 0 36 36" width="28" height="28" fill="none">
                <polygon points="18,2 33,10 33,26 18,34 3,26 3,10" stroke="#f5b82e" stroke-width="2.5" fill="rgba(245,184,46,0.14)"/>
                <path d="M18 8L24 22H12L18 8Z" fill="#f5b82e"/>
                <circle cx="18" cy="24" r="2.2" fill="#fff"/>
              </svg>
            </div>
            <div>
              <div class="brand-title">STRIKEZONE <span class="accent-gold">OPS</span></div>
              <div class="brand-sub" dir="rtl">نبرد تاکتیکی اول‌شخص سه‌بعدی</div>
            </div>
          </div>

          <div class="lobby-top-actions">
            <button id="btn-lobby-settings" class="icon-pill" title="تنظیمات / Settings">
              <span>⚙️</span>
              <span dir="rtl">تنظیمات</span>
            </button>
            <button id="btn-lobby-mute" class="icon-pill" title="صدا / Sound">
              <span class="sound-icon">🔊</span>
              <span dir="rtl">صدا</span>
            </button>
          </div>
        </header>

        <!-- Open Center 3D Operator Stage (Drag horizontally to rotate 360°) -->
        <div id="lobby-stage-drag" class="lobby-stage-drag">
          <div class="stage-rotate-hint" dir="rtl">
            <span>⟳ برای چرخش کاراکتر بکشید</span>
          </div>
        </div>

        <!-- Clean Tactical Bottom Navigation Dock -->
        <div class="lobby-bottom-dock" dir="rtl">
          <div class="lobby-nav-cards">
            <button id="btn-open-loadout" class="lobby-nav-card loadout-trigger">
              <div class="lnc-head">
                <span class="lnc-kicker">LOADOUT • تجهیزات</span>
                <span class="lnc-action">انتخاب اسلحه و نایف ›</span>
              </div>
              <div id="lobby-loadout-summary" class="lnc-value">M4A1 · AWP · KNIFE</div>
              <div id="lobby-skin-summary" class="lnc-sub">اسکین: مشکی مات</div>
            </button>

            <button id="btn-open-maps" class="lobby-nav-card map-trigger">
              <div class="lnc-head">
                <span class="lnc-kicker">MAP • نقشه نبرد</span>
                <span class="lnc-action">تغییر نقشه ›</span>
              </div>
              <div id="lobby-map-summary" class="lnc-value">NUKETOWN</div>
              <div id="lobby-map-sub" class="lnc-sub">نوک‌تاون • میدان سریع</div>
            </button>

            <button id="btn-open-mode" class="lobby-nav-card mode-trigger">
              <div class="lnc-head">
                <span class="lnc-kicker">MODE & AI • حالت بازی</span>
                <span class="lnc-action">انتخاب مود و سختی ›</span>
              </div>
              <div id="lobby-mode-summary" class="lnc-value">نبرد تیمی (TDM)</div>
              <div id="lobby-diff-summary" class="lnc-sub">سختی ربات: نرمال</div>
            </button>
          </div>

          <div class="lobby-deploy-wrap">
            <button id="btn-deploy" class="deploy-btn">
              <span class="deploy-fa">شروع نبرد</span>
              <span class="deploy-en">DEPLOY</span>
            </button>
            <div class="controls-strip" dir="rtl">
              WASD حرکت · Shift دویدن · C اسلاید · Space پرش · R ریلود · 1/2/3/4 تعویض · کلیک شلیک/زوم
            </div>
          </div>
        </div>
      </div>

      <!-- DEDICATED LOADOUT ARMORY SCREEN (FULL 3D PREVIEW + GUNS / MELEE / SKIN) -->
      <div id="loadout-screen" class="screen loadout-screen hidden">
        <header class="lobby-header">
          <button id="btn-loadout-back" class="icon-pill back-pill" dir="rtl">
            <span>→ بازگشت به لابی</span>
            <span class="back-en">BACK</span>
          </button>

          <div class="brand-lockup">
            <div>
              <div class="brand-title">LOADOUT <span class="accent-gold">ARMORY</span></div>
              <div class="brand-sub" dir="rtl">انتخاب اسلحه، سلاح سرد و اسکین با پیش‌نمایش سه‌بعدی</div>
            </div>
          </div>

          <div class="lobby-top-actions">
            <button id="btn-loadout-deploy" class="icon-pill deploy-mini-pill" dir="rtl">
              <span>شروع نبرد • DEPLOY</span>
            </button>
          </div>
        </header>

        <div class="loadout-workspace">
          <aside class="lobby-panel loadout-left-panel" dir="rtl">
            <div class="panel-section">
              <div class="section-label">تجهیزات ۲ اسلحه • 2-WEAPON LOADOUT</div>
              <div id="loadout-slot-tabs" class="loadout-slot-tabs">
                <button class="loadout-slot-btn active" data-lslot="0">
                  <span class="lslot-title">اسلات ۱ (اصلی)</span>
                  <span id="lslot-0-name" class="lslot-gun">M4A1</span>
                </button>
                <button class="loadout-slot-btn" data-lslot="1">
                  <span class="lslot-title">اسلات ۲ (دوم)</span>
                  <span id="lslot-1-name" class="lslot-gun">AWP</span>
                </button>
              </div>
              <div id="weapon-cards" class="weapon-list"></div>
            </div>

            <div class="panel-section">
              <div class="section-label">سلاح سرد • MELEE WEAPON (اسلات ۳)</div>
              <div id="melee-cards" class="melee-list"></div>
            </div>

            <div class="panel-section">
              <div class="section-label">پوشش و اسکین اسلحه • CAMO SKIN</div>
              <div id="skin-swatches" class="skin-row"></div>
            </div>
          </aside>

          <!-- Center Open 3D Gun Preview Drag Area -->
          <div id="loadout-stage-drag" class="loadout-stage-drag">
            <div class="stage-rotate-hint" dir="rtl">
              <span>⟳ برای چرخش سه‌بعدی اسلحه بکشید</span>
            </div>
          </div>

          <!-- Right Weapon Stats & Mythic Spec Sheet -->
          <aside class="loadout-specs-panel" dir="rtl">
            <div id="loadout-preview-header" class="loadout-preview-header"></div>
            <div id="weapon-stats-box" class="weapon-stats-box"></div>
          </aside>
        </div>
      </div>

      <!-- MAP SELECTOR MODAL -->
      <div id="map-modal" class="modal-backdrop hidden">
        <div class="tactical-modal selector-modal" dir="rtl">
          <div class="modal-header">انتخاب نقشه نبرد • SELECT MAP</div>
          <div id="map-cards" class="map-row"></div>
          <button id="btn-map-close" class="modal-btn primary">تایید نقشه • DONE</button>
        </div>
      </div>

      <!-- GAME MODE & AI DIFFICULTY MODAL -->
      <div id="mode-modal" class="modal-backdrop hidden">
        <div class="tactical-modal selector-modal" dir="rtl">
          <div class="modal-header">انتخاب حالت و سختی • MODE & AI</div>
          <div class="settings-section">
            <div class="section-label">حالت بازی • GAME MODE</div>
            <div id="mode-cards" class="mode-row"></div>
          </div>
          <div class="settings-section">
            <div class="section-label">درجه سختی هوش مصنوعی • AI DIFFICULTY</div>
            <div id="lobby-diff-cards" class="diff-grid-4"></div>
          </div>
          <button id="btn-mode-close" class="modal-btn primary">تایید • DONE</button>
        </div>
      </div>

      <!-- IN-GAME HUD -->
      <div id="hud-screen" class="screen hud-screen hidden">
        <!-- Top Left: COD Mobile Score & Timer + Kill Feed -->
        <div class="hud-top-left">
          <div class="score-cluster">
            <div class="team-shield">
              <svg viewBox="0 0 40 40" width="34" height="34" fill="none">
                <polygon points="20,2 36,10 32,30 20,38 8,30 4,10" fill="#132238" stroke="#38bdf8" stroke-width="2.2"/>
                <path d="M20 9L27 25H13L20 9Z" fill="#38bdf8"/>
              </svg>
              <div id="hud-timer" class="hud-timer">08:00</div>
            </div>

            <div class="score-bars-wrap">
              <div class="score-row">
                <span id="hud-blue-score" class="score-num blue">0</span>
                <div class="score-track"><div id="hud-blue-bar" class="score-fill blue" style="width:0%"></div></div>
                <span id="hud-target-text" class="target-badge">TARGET: 30</span>
              </div>
              <div class="score-row">
                <span id="hud-red-score" class="score-num red">0</span>
                <div class="score-track"><div id="hud-red-bar" class="score-fill red" style="width:0%"></div></div>
                <span class="tab-hint">[TAB] SCORE</span>
              </div>
            </div>
          </div>

          <div id="hud-killfeed" class="killfeed"></div>
        </div>

        <!-- Top Right: Radar Minimap + Quick Buttons -->
        <div class="hud-top-right">
          <div class="hud-quick-btns">
            <span id="hud-fps" class="hud-fps-badge">60 FPS</span>
            <button id="btn-hud-touch" class="hud-icon-btn" title="Touch Controls">🎮</button>
            <button id="btn-hud-mute" class="hud-icon-btn" title="Mute">🔊</button>
            <button id="btn-hud-pause" class="hud-icon-btn" title="Pause">❚❚</button>
          </div>
          <div class="radar-frame">
            <canvas id="radar-canvas" width="144" height="144"></canvas>
            <div class="radar-compass">N</div>
          </div>
        </div>

        <!-- Center Crosshair + Hitmarker + Callout -->
        <div id="hud-crosshair" class="crosshair">
          <span class="ch-tick ch-top"></span>
          <span class="ch-tick ch-bottom"></span>
          <span class="ch-tick ch-left"></span>
          <span class="ch-tick ch-right"></span>
          <span class="ch-dot"></span>
        </div>

        <div id="hud-hitmarker" class="hitmarker hidden">
          <span class="hm-line hm-1"></span>
          <span class="hm-line hm-2"></span>
          <span class="hm-line hm-3"></span>
          <span class="hm-line hm-4"></span>
        </div>

        <div id="hud-callout" class="kill-callout hidden"></div>

        <!-- Sniper Scope Overlay -->
        <div id="scope-overlay" class="scope-overlay hidden">
          <div class="scope-ring">
            <div class="scope-line-h"></div>
            <div class="scope-line-v"></div>
            <div class="scope-dot"></div>
          </div>
        </div>

        <!-- Damage Vignette -->
        <div id="damage-flash" class="damage-flash hidden"></div>

        <!-- Click to Lock Pointer Prompt -->
        <div id="lock-prompt" class="lock-prompt hidden" dir="rtl">
          برای قفل نشانه‌گیری و شلیک روی صفحه کلیک کنید (ESC برای توقف)
        </div>

        <!-- Respawn Overlay -->
        <div id="respawn-overlay" class="respawn-overlay hidden" dir="rtl">
          <div class="respawn-card">
            <div class="respawn-title">کشته شدید • ELIMINATED</div>
            <div class="respawn-sub">بازگشت به نبرد تا <span id="respawn-time">3.0</span> ثانیه</div>
          </div>
        </div>

        <!-- Context Interact & Medkit Heal Floating Action Buttons -->
        <button id="btn-hud-interact" class="hud-action-pill hud-interact-btn hidden" dir="rtl">
          <span class="hap-icon">📦</span>
          <span id="hud-interact-text">باز کردن جعبه [E]</span>
        </button>

        <button id="btn-hud-heal" class="hud-action-pill hud-heal-btn hidden" dir="rtl">
          <span class="hap-icon">➕</span>
          <span id="hud-heal-label">افزایش HP (+${MEDKIT_HEAL_AMOUNT})</span>
          <span class="hap-key">[H]</span>
          <div class="hud-heal-track"><div id="hud-heal-progress" class="hud-heal-progress"></div></div>
        </button>

        <!-- Bottom Center: Weapon Slots + Ammo + HP Bar -->
        <div class="hud-bottom-center">
          <div id="hud-reload-wrap" class="reload-bar-wrap hidden">
            <span class="reload-label">RELOADING</span>
            <div class="reload-track"><div id="hud-reload-fill" class="reload-fill"></div></div>
          </div>

          <div class="weapon-dock">
            <div id="hud-weapon-slots" class="hud-slots"></div>
            <div class="ammo-box">
              <span id="hud-ammo-mag" class="ammo-mag">30</span>
              <span class="ammo-sep">/</span>
              <span id="hud-ammo-res" class="ammo-res">150</span>
            </div>
          </div>

          <div class="hp-bar-wrap">
            <span id="hud-hp-text" class="hp-num">100</span>
            <span class="hp-label">HP</span>
            <div class="hp-track">
              <div id="hud-hp-fill" class="hp-fill" style="width:100%"></div>
            </div>
          </div>
        </div>

        <!-- Mobile Touch Controls -->
        <div id="touch-controls" class="touch-controls hidden">
          <div id="touch-stick-zone" class="touch-stick-zone">
            <div id="touch-stick-base" class="touch-stick-base">
              <div id="touch-stick-knob" class="touch-stick-knob"></div>
            </div>
          </div>
          <div id="touch-look-zone" class="touch-look-zone"></div>
          <button id="tbtn-fire" class="tbtn tbtn-fire" aria-label="Fire">
            <svg class="fire-sharp-icon" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
              <polygon points="18,1 32,20 22,17 18,34 14,17 4,20" />
            </svg>
            <span id="tbtn-fire-label">FIRE</span>
          </button>
          <button id="tbtn-ads" class="tbtn tbtn-ads tbtn-circle">ADS</button>
          <button id="tbtn-jump" class="tbtn tbtn-circle tbtn-move">JUMP</button>
          <button id="tbtn-crouch" class="tbtn tbtn-circle tbtn-move">SLIDE</button>
          <button id="tbtn-reload" class="tbtn tbtn-circle">RELOAD</button>
        </div>
      </div>

      <!-- TAB SCOREBOARD OVERLAY -->
      <div id="scoreboard-overlay" class="modal-backdrop hidden">
        <div class="tactical-modal scoreboard-modal" dir="rtl">
          <div class="modal-header">
            <span>جدول امتیازات نبرد • SCOREBOARD</span>
          </div>
          <div id="scoreboard-body" class="scoreboard-body"></div>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div id="pause-modal" class="modal-backdrop hidden">
        <div class="tactical-modal pause-modal" dir="rtl">
          <div class="modal-header">توقف بازی • PAUSED</div>
          <div class="pause-controls">
            <label class="sens-row">
              <span>سرعت چرخش و ایم: <strong id="pause-sens-val" class="accent-gold">4.8</strong></span>
              <input id="sens-slider" type="range" min="1" max="10" step="0.2" value="4.8" />
            </label>
            <button id="btn-pause-settings" class="modal-btn secondary">⚙️ تنظیمات گرافیک و فریم‌ریت • SETTINGS</button>
            <button id="btn-resume" class="modal-btn primary">ادامه نبرد • RESUME</button>
            <button id="btn-pause-lobby" class="modal-btn secondary">بازگشت به لابی • LOBBY</button>
          </div>
        </div>
      </div>

      <!-- SETTINGS MODAL (LOBBY + PAUSE) -->
      <div id="settings-modal" class="modal-backdrop hidden">
        <div class="tactical-modal settings-modal" dir="rtl">
          <div class="modal-header">تنظیمات گرافیک و کنترل • SETTINGS</div>

          <div class="settings-section">
            <div class="section-label">کیفیت گرافیک • GRAPHICS QUALITY</div>
            <div id="graphics-presets" class="preset-grid-4"></div>
          </div>

          <div class="settings-section">
            <div class="section-label">نرخ فریم هدف • MAX FPS (تا ۱۲۰ فریم)</div>
            <div id="fps-options" class="fps-grid-4"></div>
          </div>

          <div class="settings-section">
            <div class="section-label">درجه سختی هوش مصنوعی • AI DIFFICULTY</div>
            <div id="settings-diff-options" class="preset-grid-4"></div>
          </div>

          <div class="settings-section">
            <div class="section-label">سرعت نشانه‌گیری • AIM SENSITIVITY</div>
            <label class="sens-row">
              <span>حساسیت ماوس و لمس: <strong id="settings-sens-val" class="accent-gold">4.8</strong></span>
              <input id="settings-sens-slider" type="range" min="1" max="10" step="0.2" value="4.8" />
            </label>
          </div>

          <div class="settings-section">
            <div class="section-label">تنظیمات تیراندازی و چیدمان • COMBAT & HUD</div>
            <div class="settings-toggle-row">
              <div>
                <div class="sc-title">ایم خودکار هنگام شلیک • AUTO-ADS ON FIRE</div>
                <div class="sc-sub">با فشردن دکمه شلیک، نشانه اسلحه به‌صورت خودکار باز می‌شود</div>
              </div>
              <button id="btn-toggle-auto-ads" class="toggle-switch" type="button" aria-pressed="false">
                <span class="toggle-knob"></span>
              </button>
            </div>
            <button id="btn-open-layout-editor" class="modal-btn secondary layout-open-btn" type="button">
              📐 تنظیم دلخواه چیدمان و اندازه دکمه‌های گیم‌پلی • CUSTOMIZE HUD
            </button>
          </div>

          <button id="btn-settings-close" class="modal-btn primary">تایید و بازگشت • DONE</button>
        </div>
      </div>

      <!-- INTERACTIVE HUD LAYOUT EDITOR -->
      <div id="layout-editor-overlay" class="layout-editor-overlay hidden">
        <div id="layout-editor-stage" class="layout-editor-stage"></div>
        <div class="layout-editor-toolbar" dir="rtl">
          <div class="le-title">چیدمان دلخواه دکمه‌ها • هر دکمه را بکشید و رها کنید</div>
          <div class="le-controls-row">
            <span class="le-sel-chip">انتخاب: <strong id="le-selected-name" class="accent-gold">دکمه شلیک (FIRE)</strong></span>
            <label class="le-scale-wrap">
              <span>اندازه: <strong id="le-scale-val" class="accent-gold">100%</strong></span>
              <input id="le-scale-slider" type="range" min="65" max="150" step="5" value="100" />
            </label>
          </div>
          <div class="le-actions-row">
            <button id="btn-le-reset" class="modal-btn secondary" type="button">بازنشانی پیش‌فرض</button>
            <button id="btn-le-cancel" class="modal-btn secondary" type="button">انصراف</button>
            <button id="btn-le-save" class="modal-btn primary" type="button">ذخیره چیدمان</button>
          </div>
        </div>
      </div>

      <!-- MATCH END MODAL -->
      <div id="gameover-modal" class="modal-backdrop hidden">
        <div class="tactical-modal gameover-modal" dir="rtl">
          <div id="gameover-banner" class="gameover-banner">VICTORY</div>
          <div id="gameover-sub" class="gameover-sub"></div>
          <div id="gameover-board" class="scoreboard-body"></div>
          <div class="gameover-actions">
            <button id="btn-play-again" class="modal-btn primary">بازی مجدد • DEPLOY AGAIN</button>
            <button id="btn-end-lobby" class="modal-btn secondary">بازگشت به لابی • LOBBY</button>
          </div>
        </div>
      </div>
    `;

    this.lobbyEl = this.q('#lobby-screen');
    this.loadoutEl = this.q('#loadout-screen');
    this.mapModalEl = this.q('#map-modal');
    this.modeModalEl = this.q('#mode-modal');
    this.hudEl = this.q('#hud-screen');
    this.pauseEl = this.q('#pause-modal');
    this.settingsEl = this.q('#settings-modal');
    this.gameoverEl = this.q('#gameover-modal');
    this.scoreboardEl = this.q('#scoreboard-overlay');
    this.touchEl = this.q('#touch-controls');

    this.radarCanvas = this.q('#radar-canvas') as HTMLCanvasElement;
    this.radarCtx = this.radarCanvas.getContext('2d')!;

    this.timerEl = this.q('#hud-timer');
    this.fpsBadgeEl = this.q('#hud-fps');
    this.blueScoreEl = this.q('#hud-blue-score');
    this.redScoreEl = this.q('#hud-red-score');
    this.blueBarEl = this.q('#hud-blue-bar');
    this.redBarEl = this.q('#hud-red-bar');
    this.targetTextEl = this.q('#hud-target-text');
    this.killFeedEl = this.q('#hud-killfeed');
    this.ammoMagEl = this.q('#hud-ammo-mag');
    this.ammoResEl = this.q('#hud-ammo-res');
    this.reloadBarWrap = this.q('#hud-reload-wrap');
    this.reloadBarFill = this.q('#hud-reload-fill');
    this.hpTextEl = this.q('#hud-hp-text');
    this.hpBarFill = this.q('#hud-hp-fill');
    this.crosshairEl = this.q('#hud-crosshair');
    this.scopeOverlayEl = this.q('#scope-overlay');
    this.scopeRingEl = this.q('.scope-ring');
    this.hitmarkerEl = this.q('#hud-hitmarker');
    this.damageFlashEl = this.q('#damage-flash');
    this.calloutEl = this.q('#hud-callout');
    this.respawnOverlayEl = this.q('#respawn-overlay');
    this.respawnTimeEl = this.q('#respawn-time');
    this.lockPromptEl = this.q('#lock-prompt');
    this.muteBtnHud = this.q('#btn-hud-mute');
    this.muteBtnLobby = this.q('#btn-lobby-mute');
    this.touchAdsBtn = this.q('#tbtn-ads');
    this.touchSlideBtn = this.q('#tbtn-crouch');
    this.touchFireLabelEl = this.q('#tbtn-fire-label');
    this.hudHealBtn = this.q('#btn-hud-heal');
    this.hudHealLabelEl = this.q('#hud-heal-label');
    this.hudHealProgressEl = this.q('#hud-heal-progress');
    this.hudInteractBtn = this.q('#btn-hud-interact');
    this.hudInteractTextEl = this.q('#hud-interact-text');
    this.autoAdsToggleBtn = this.q('#btn-toggle-auto-ads');
    this.layoutEditorEl = this.q('#layout-editor-overlay');
    this.layoutStageEl = this.q('#layout-editor-stage');
    this.layoutScaleSlider = this.q('#le-scale-slider') as HTMLInputElement;
    this.layoutScaleValEl = this.q('#le-scale-val');
    this.layoutSelectedLabelEl = this.q('#le-selected-name');

    this.renderLobbySelectors();
    this.renderSettingsOptions();
    this.renderHudWeaponSlots();
    this.bindButtonEvents();
    this.syncSettingsUI();
    this.syncTouchVisibility();
  }

  private q(sel: string): HTMLElement {
    return this.root.querySelector(sel) as HTMLElement;
  }

  private renderLobbySelectors(): void {
    const weaponContainer = this.q('#weapon-cards');
    weaponContainer.innerHTML = WEAPON_ORDER.map((id) => {
      const w = WEAPONS[id];
      const isMythic = w.rarity === 'mythic';
      return `
        <button class="weapon-card ${isMythic ? 'rarity-mythic' : ''}" data-weapon="${id}">
          <span class="wc-slot-badge"></span>
          ${isMythic ? '<span class="mythic-badge">MYTHIC</span>' : ''}
          <div class="wc-top">
            <span class="wc-name">${w.name}</span>
            <span class="wc-cat">${w.categoryFa}</span>
          </div>
          <div class="wc-svg">${weaponSvg(id)}</div>
        </button>
      `;
    }).join('');

    const meleeContainer = this.q('#melee-cards');
    meleeContainer.innerHTML = MELEE_ORDER.map((id) => {
      const m = MELEES[id];
      return `
        <button class="melee-card" data-melee="${id}">
          <span class="mc-badge">اسلات ۳</span>
          <div class="wc-top">
            <span class="wc-name">${m.nameFa}</span>
            <span class="wc-cat">برد دقیق ${m.reach.toFixed(2)}m</span>
          </div>
          <div class="wc-svg">${meleeSvg(id)}</div>
        </button>
      `;
    }).join('');

    const skinContainer = this.q('#skin-swatches');
    skinContainer.innerHTML = SKIN_ORDER.map((id) => {
      const s = SKINS[id];
      return `
        <button class="skin-chip" data-skin="${id}">
          <span class="skin-dot" style="background:linear-gradient(135deg, ${s.swatchColor}, ${s.accentColor})"></span>
          <span class="skin-name">${s.nameFa}</span>
        </button>
      `;
    }).join('');

    const mapContainer = this.q('#map-cards');
    mapContainer.innerHTML = MAP_ORDER.map((id) => {
      const m = MAPS[id];
      return `
        <button class="map-card" data-map="${id}">
          <div class="mc-en">${m.nameEn}</div>
          <div class="mc-fa">${m.nameFa}</div>
          <div class="mc-sub">${m.subtitleFa}</div>
        </button>
      `;
    }).join('');

    const modeContainer = this.q('#mode-cards');
    modeContainer.innerHTML = GAME_MODE_ORDER.map((id) => {
      const gm = GAME_MODES[id];
      return `
        <button class="mode-card ${id === 'knives' ? 'mode-card-knives' : ''}" data-mode="${id}">
          <div class="md-fa">${gm.nameFa}</div>
          <div class="md-desc">${gm.descFa}</div>
        </button>
      `;
    }).join('');

    const lobbyDiffEl = this.q('#lobby-diff-cards');
    lobbyDiffEl.innerHTML = BOT_DIFFICULTY_ORDER.map((id) => {
      const d = BOT_DIFFICULTY_CONFIGS[id];
      return `
        <button class="diff-chip" data-diff="${id}" title="${d.descFa}">
          <span class="dc-fa">${d.nameFa}</span>
          <span class="dc-en">${d.nameEn}</span>
        </button>
      `;
    }).join('');
  }

  private renderSettingsOptions(): void {
    const presetsEl = this.q('#graphics-presets');
    presetsEl.innerHTML = GRAPHICS_PRESETS.map(
      (p) => `
      <button class="setting-chip" data-gfx="${p.id}">
        <span class="sc-title">${p.nameFa}</span>
        <span class="sc-sub">${p.descFa}</span>
      </button>
    `
    ).join('');

    const fpsEl = this.q('#fps-options');
    fpsEl.innerHTML = FPS_OPTIONS.map(
      (fps) => `
      <button class="fps-chip" data-fps="${fps}">
        <span class="fps-num">${fps}</span>
        <span class="fps-unit">FPS</span>
      </button>
    `
    ).join('');

    const settingsDiffEl = this.q('#settings-diff-options');
    settingsDiffEl.innerHTML = BOT_DIFFICULTY_ORDER.map((id) => {
      const d = BOT_DIFFICULTY_CONFIGS[id];
      return `
        <button class="setting-chip" data-diff="${id}">
          <span class="sc-title">${d.nameFa} • ${d.nameEn}</span>
          <span class="sc-sub">${d.descFa}</span>
        </button>
      `;
    }).join('');
  }

  public refreshWeaponSlots(): void {
    this.renderHudWeaponSlots();
  }

  private renderHudWeaponSlots(): void {
    const container = this.q('#hud-weapon-slots');
    const isKnives = this.engine.selectedMode === 'knives';
    const gunSlots = isKnives
      ? ''
      : this.engine.loadoutWeapons
          .map((id, idx) => {
            const w = WEAPONS[id];
            return `
            <button class="hud-slot" data-slot-index="${idx}">
              <span class="slot-num">${idx + 1}</span>
              ${weaponSvg(id)}
              <span class="slot-name">${w.name}</span>
            </button>
          `;
          })
          .join('');

    const mId = this.engine.selectedMelee;
    const m = MELEES[mId];
    const meleeSlot = `
      <button class="hud-slot hud-slot-melee" data-slot-index="2">
        <span class="slot-num">3</span>
        ${meleeSvg(mId)}
        <span class="slot-name">${m.name}</span>
      </button>
    `;

    const medkitSlot = `
      <button id="hud-slot-medkit" class="hud-slot hud-slot-medkit hidden" data-slot-index="3">
        <span class="slot-num">4</span>
        ${medkitSvg()}
        <span class="slot-name">MEDKIT <span id="hud-medkit-count">×0</span></span>
      </button>
    `;

    container.innerHTML = gunSlots + meleeSlot + medkitSlot;
    this.hudMedkitSlotBtn = container.querySelector('#hud-slot-medkit');
    this.hudMedkitCountEl = container.querySelector('#hud-medkit-count');

    let lastSlotTouch = 0;
    container.querySelectorAll('.hud-slot').forEach((btn) => {
      const htmlBtn = btn as HTMLElement;
      const slotIdx = Number(htmlBtn.dataset.slotIndex) as 0 | 1 | 2 | 3;
      btn.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          lastSlotTouch = Date.now();
          this.engine.sound.unlock();
          this.engine.switchToSlot(slotIdx);
          htmlBtn.blur();
        },
        { passive: false }
      );
      btn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        htmlBtn.blur();
        if (Date.now() - lastSlotTouch < 450) return;
        this.engine.switchToSlot(slotIdx);
      });
    });
  }

  private bindButtonEvents(): void {
    this.root.querySelectorAll('[data-lslot]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const slot = Number((el as HTMLElement).dataset.lslot) as 0 | 1;
        this.engine.setLobbySlot(slot);
        this.syncLobbySelection();
      });
    });

    this.root.querySelectorAll('[data-weapon]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const id = (el as HTMLElement).dataset.weapon as WeaponId;
        this.engine.setWeapon(id);
        this.syncLobbySelection();
      });
    });

    this.root.querySelectorAll('[data-melee]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const id = (el as HTMLElement).dataset.melee as MeleeId;
        this.engine.setMelee(id);
        this.syncLobbySelection();
      });
    });

    this.root.querySelectorAll('[data-skin]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const id = (el as HTMLElement).dataset.skin as SkinId;
        this.engine.setSkin(id);
        this.syncLobbySelection();
      });
    });

    this.root.querySelectorAll('[data-map]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const id = (el as HTMLElement).dataset.map as MapId;
        this.engine.setMap(id);
        this.syncLobbySelection();
      });
    });

    this.root.querySelectorAll('[data-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const id = (el as HTMLElement).dataset.mode as GameMode;
        this.engine.setMode(id);
        this.syncLobbySelection();
      });
    });

    this.q('#btn-deploy').addEventListener('click', () => {
      this.engine.deployMatch();
    });
    this.q('#btn-loadout-deploy').addEventListener('click', () => {
      this.engine.deployMatch();
    });

    // Main Lobby Navigation -> Dedicated Loadout Screen / Map Modal / Mode Modal
    this.q('#btn-open-loadout').addEventListener('click', () => {
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.lobbyEl.classList.add('hidden');
      this.loadoutEl.classList.remove('hidden');
      this.engine.setLobbyViewMode('loadout');
      this.syncLobbySelection();
    });
    this.q('#btn-loadout-back').addEventListener('click', () => {
      this.engine.sound.playUiClick();
      this.loadoutEl.classList.add('hidden');
      this.lobbyEl.classList.remove('hidden');
      this.engine.setLobbyViewMode('main');
      this.syncLobbySelection();
    });

    const openMapModal = () => {
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.mapModalEl.classList.remove('hidden');
    };
    const closeMapModal = () => {
      this.engine.sound.playUiClick();
      this.mapModalEl.classList.add('hidden');
    };
    this.q('#btn-open-maps').addEventListener('click', openMapModal);
    this.q('#btn-map-close').addEventListener('click', closeMapModal);
    this.mapModalEl.addEventListener('click', (e) => {
      if (e.target === this.mapModalEl) closeMapModal();
    });

    const openModeModal = () => {
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.modeModalEl.classList.remove('hidden');
    };
    const closeModeModal = () => {
      this.engine.sound.playUiClick();
      this.modeModalEl.classList.add('hidden');
    };
    this.q('#btn-open-mode').addEventListener('click', openModeModal);
    this.q('#btn-mode-close').addEventListener('click', closeModeModal);
    this.modeModalEl.addEventListener('click', (e) => {
      if (e.target === this.modeModalEl) closeModeModal();
    });

    // 360° pointer/touch drag rotation on Main Operator & Loadout Weapon stages
    const bindStageDrag = (el: HTMLElement) => {
      let dragging = false;
      let lastX = 0;
      el.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastX = e.clientX;
        el.setPointerCapture(e.pointerId);
      });
      el.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        this.engine.addLobbyDragYaw(dx);
      });
      const stopDrag = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
      };
      el.addEventListener('pointerup', stopDrag);
      el.addEventListener('pointercancel', stopDrag);
    };
    bindStageDrag(this.q('#lobby-stage-drag'));
    bindStageDrag(this.q('#loadout-stage-drag'));

    const bindHudTapBtn = (btn: HTMLElement, fn: () => void, unlockAudio = true) => {
      let lastTouch = 0;
      btn.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          lastTouch = Date.now();
          if (unlockAudio) this.engine.sound.unlock();
          fn();
          btn.blur();
        },
        { passive: false }
      );
      btn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        btn.blur();
        if (Date.now() - lastTouch < 450) return;
        if (unlockAudio) this.engine.sound.unlock();
        fn();
      });
    };

    const toggleMute = () => {
      const nextMuted = !this.engine.sound.isMuted();
      this.engine.sound.setMuted(nextMuted);
      this.syncMuteButtons();
      if (!nextMuted) {
        this.engine.sound.playUiClick();
      }
    };
    this.muteBtnLobby.addEventListener('click', () => {
      toggleMute();
      this.muteBtnLobby.blur();
    });
    bindHudTapBtn(this.muteBtnHud, toggleMute, false);

    bindHudTapBtn(this.q('#btn-hud-pause'), () => {
      this.engine.sound.playUiClick();
      this.engine.pauseGame();
    });

    bindHudTapBtn(this.q('#btn-hud-touch'), () => {
      this.engine.sound.playUiClick();
      this.touchEnabled = !this.touchEnabled;
      this.syncTouchVisibility();
    });

    this.q('#btn-resume').addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.engine.resumeGame();
    });

    this.q('#btn-pause-lobby').addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.engine.sound.playUiClick();
      this.engine.returnToLobby();
    });

    this.q('#btn-play-again').addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.engine.deployMatch();
    });

    this.q('#btn-end-lobby').addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.engine.sound.playUiClick();
      this.engine.returnToLobby();
    });

    // Escape closes active UI modals outside active unpaused combat
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (!this.layoutEditorEl.classList.contains('hidden')) {
        this.layoutEditorEl.classList.add('hidden');
      } else if (!this.settingsEl.classList.contains('hidden')) {
        this.settingsEl.classList.add('hidden');
      } else if (!this.mapModalEl.classList.contains('hidden')) {
        this.mapModalEl.classList.add('hidden');
      } else if (!this.modeModalEl.classList.contains('hidden')) {
        this.modeModalEl.classList.add('hidden');
      }
    });

    // Settings Modal Triggers (from Lobby & Pause)
    const openSettings = () => {
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.syncSettingsUI();
      this.settingsEl.classList.remove('hidden');
    };
    const closeSettings = () => {
      this.engine.sound.playUiClick();
      this.settingsEl.classList.add('hidden');
    };

    this.q('#btn-lobby-settings').addEventListener('click', openSettings);
    this.q('#btn-pause-settings').addEventListener('click', openSettings);
    this.q('#btn-settings-close').addEventListener('click', closeSettings);
    this.settingsEl.addEventListener('click', (e) => {
      if (e.target === this.settingsEl) closeSettings();
    });

    this.root.querySelectorAll('[data-gfx]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const gfx = (el as HTMLElement).dataset.gfx as GraphicsQuality;
        this.engine.updateSettings({ graphicsQuality: gfx });
        this.syncSettingsUI();
      });
    });

    this.root.querySelectorAll('[data-fps]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const fps = Number((el as HTMLElement).dataset.fps) as TargetFps;
        this.engine.updateSettings({ targetFps: fps });
        this.syncSettingsUI();
      });
    });

    this.root.querySelectorAll('[data-diff]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.sound.unlock();
        this.engine.sound.playUiClick();
        const diff = (el as HTMLElement).dataset.diff as BotDifficulty;
        this.engine.updateSettings({ botDifficulty: diff });
        this.syncSettingsUI();
        this.syncLobbySelection();
      });
    });

    const sensSlider = this.q('#sens-slider') as HTMLInputElement;
    const settingsSensSlider = this.q('#settings-sens-slider') as HTMLInputElement;
    const onSensChange = (valStr: string) => {
      const val = parseFloat(valStr);
      this.engine.updateSettings({ sensitivity: val });
      this.syncSettingsUI();
    };
    sensSlider.addEventListener('input', () => onSensChange(sensSlider.value));
    settingsSensSlider.addEventListener('input', () => onSensChange(settingsSensSlider.value));

    this.autoAdsToggleBtn.addEventListener('click', () => {
      this.engine.sound.unlock();
      this.engine.sound.playUiClick();
      this.engine.updateSettings({ autoAdsOnFire: !this.engine.settings.autoAdsOnFire });
      this.syncSettingsUI();
    });

    // HUD Heal & Interact Action Buttons (both click + instant touchstart)
    bindHudTapBtn(this.hudHealBtn, () => this.engine.triggerHeal());
    bindHudTapBtn(this.hudInteractBtn, () => this.engine.triggerInteract());

    // HUD Layout Editor Events
    this.q('#btn-open-layout-editor').addEventListener('click', () => {
      this.engine.sound.playUiClick();
      this.openLayoutEditor();
    });
    this.q('#btn-le-reset').addEventListener('click', () => {
      this.engine.sound.playUiClick();
      this.draftLayout = UIManager.cloneLayout(DEFAULT_HUD_LAYOUT);
      this.renderLayoutEditorNodes();
      this.syncLayoutEditorToolbar();
    });
    this.q('#btn-le-cancel').addEventListener('click', () => {
      this.engine.sound.playUiClick();
      this.layoutEditorEl.classList.add('hidden');
    });
    this.q('#btn-le-save').addEventListener('click', () => {
      this.engine.sound.playUiClick();
      const saved = UIManager.cloneLayout(this.draftLayout);
      this.engine.setHudLayout(saved);
      this.applyHudLayout(saved);
      this.layoutEditorEl.classList.add('hidden');
    });
    this.layoutScaleSlider.addEventListener('input', () => {
      const pct = parseFloat(this.layoutScaleSlider.value);
      this.draftLayout[this.selectedEditorControl].scale = pct / 100;
      this.layoutScaleValEl.textContent = `${Math.round(pct)}%`;
      const node = this.layoutStageEl.querySelector(
        `[data-control-id="${this.selectedEditorControl}"]`
      ) as HTMLElement | null;
      if (node) {
        const p = this.draftLayout[this.selectedEditorControl];
        node.style.transform = `translate(-50%, -50%) scale(${p.scale})`;
      }
    });
  }

  private openLayoutEditor(): void {
    this.draftLayout = UIManager.cloneLayout(this.engine.getHudLayout());
    this.selectedEditorControl = 'fire';
    this.renderLayoutEditorNodes();
    this.syncLayoutEditorToolbar();
    this.layoutEditorEl.classList.remove('hidden');
  }

  private syncLayoutEditorToolbar(): void {
    const placement = this.draftLayout[this.selectedEditorControl];
    this.layoutSelectedLabelEl.textContent = HUD_CONTROL_LABELS[this.selectedEditorControl];
    const pct = Math.round(placement.scale * 100);
    this.layoutScaleSlider.value = String(pct);
    this.layoutScaleValEl.textContent = `${pct}%`;
    this.layoutStageEl.querySelectorAll('.le-node').forEach((el) => {
      el.classList.toggle(
        'selected',
        (el as HTMLElement).dataset.controlId === this.selectedEditorControl
      );
    });
  }

  private renderLayoutEditorNodes(): void {
    const ids = Object.keys(DEFAULT_HUD_LAYOUT) as HudControlId[];
    this.layoutStageEl.innerHTML = ids
      .map((id) => {
        const p = this.draftLayout[id];
        const shapeCls =
          id === 'fire'
            ? 'le-fire'
            : id === 'stick' || id === 'jump' || id === 'crouch' || id === 'ads' || id === 'reload'
              ? 'le-circle'
              : 'le-pill';
        return `
          <div
            class="le-node ${shapeCls} ${id === this.selectedEditorControl ? 'selected' : ''}"
            data-control-id="${id}"
            style="left:${p.xPct}%;top:${p.yPct}%;transform:translate(-50%,-50%) scale(${p.scale})"
          >
            <span class="le-node-title">${HUD_CONTROL_LABELS[id]}</span>
          </div>
        `;
      })
      .join('');

    this.layoutStageEl.querySelectorAll('.le-node').forEach((el) => {
      const node = el as HTMLElement;
      const id = node.dataset.controlId as HudControlId;
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let originXPct = 0;
      let originYPct = 0;

      node.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.selectedEditorControl = id;
        this.syncLayoutEditorToolbar();
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        originXPct = this.draftLayout[id].xPct;
        originYPct = this.draftLayout[id].yPct;
        node.setPointerCapture(e.pointerId);
      });

      node.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const dxPct = ((e.clientX - startX) / w) * 100;
        const dyPct = ((e.clientY - startY) / h) * 100;
        const nx = Math.min(95, Math.max(5, originXPct + dxPct));
        const ny = Math.min(94, Math.max(10, originYPct + dyPct));
        this.draftLayout[id].xPct = Math.round(nx * 10) / 10;
        this.draftLayout[id].yPct = Math.round(ny * 10) / 10;
        node.style.left = `${this.draftLayout[id].xPct}%`;
        node.style.top = `${this.draftLayout[id].yPct}%`;
      });

      const stopDrag = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        if (node.hasPointerCapture(e.pointerId)) {
          node.releasePointerCapture(e.pointerId);
        }
      };
      node.addEventListener('pointerup', stopDrag);
      node.addEventListener('pointercancel', stopDrag);
    });
  }

  public applyHudLayout(layout: HudLayoutConfig): void {
    const selectorMap: Record<HudControlId, string> = {
      stick: '#touch-stick-zone',
      fire: '#tbtn-fire',
      ads: '#tbtn-ads',
      jump: '#tbtn-jump',
      crouch: '#tbtn-crouch',
      reload: '#tbtn-reload',
      heal: '#btn-hud-heal',
      interact: '#btn-hud-interact',
      slots: '.hud-bottom-center',
    };

    (Object.keys(selectorMap) as HudControlId[]).forEach((id) => {
      const el = this.root.querySelector(selectorMap[id]) as HTMLElement | null;
      const p = layout[id];
      if (!el || !p) return;
      el.style.position = 'fixed';
      el.style.left = `${p.xPct}%`;
      el.style.top = `${p.yPct}%`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = `translate(-50%, -50%) scale(${p.scale})`;
    });
  }

  private syncSettingsUI(): void {
    const { graphicsQuality, targetFps, sensitivity, botDifficulty, autoAdsOnFire } =
      this.engine.settings;
    this.root.querySelectorAll('[data-gfx]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.gfx === graphicsQuality);
    });
    this.root.querySelectorAll('[data-fps]').forEach((el) => {
      el.classList.toggle('active', Number((el as HTMLElement).dataset.fps) === targetFps);
    });
    this.root.querySelectorAll('[data-diff]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.diff === botDifficulty);
    });
    const sensText = sensitivity.toFixed(1);
    (this.q('#sens-slider') as HTMLInputElement).value = String(sensitivity);
    (this.q('#settings-sens-slider') as HTMLInputElement).value = String(sensitivity);
    this.q('#pause-sens-val').textContent = sensText;
    this.q('#settings-sens-val').textContent = sensText;

    this.autoAdsToggleBtn.classList.toggle('active', autoAdsOnFire);
    this.autoAdsToggleBtn.setAttribute('aria-pressed', String(autoAdsOnFire));
  }

  private syncMuteButtons(): void {
    const muted = this.engine.sound.isMuted();
    const icon = muted ? '🔇' : '🔊';
    this.muteBtnHud.textContent = icon;
    this.muteBtnHud.setAttribute('aria-pressed', String(muted));
    this.muteBtnHud.title = muted ? 'وصل صدا / Unmute' : 'قطع صدا / Mute';
    const lobbyIcon = this.muteBtnLobby.querySelector('.sound-icon');
    if (lobbyIcon) lobbyIcon.textContent = icon;
    this.muteBtnLobby.setAttribute('aria-pressed', String(muted));
  }

  private syncTouchVisibility(): void {
    this.touchEl.classList.toggle('hidden', !this.touchEnabled);
    const touchBtn = this.q('#btn-hud-touch');
    touchBtn.setAttribute('aria-pressed', String(this.touchEnabled));
  }

  private syncLobbySelection(): void {
    const [slot0Weapon, slot1Weapon] = this.engine.loadoutWeapons;
    this.q('#lslot-0-name').textContent = WEAPONS[slot0Weapon].name;
    this.q('#lslot-1-name').textContent = WEAPONS[slot1Weapon].name;
    this.root.querySelectorAll('[data-lslot]').forEach((el) => {
      el.classList.toggle(
        'active',
        Number((el as HTMLElement).dataset.lslot) === this.engine.activeLobbySlot
      );
    });

    this.root.querySelectorAll('[data-weapon]').forEach((el) => {
      const wid = (el as HTMLElement).dataset.weapon as WeaponId;
      el.classList.toggle(
        'active',
        this.engine.lobbyShowcaseMode === 'gun' && wid === this.engine.selectedWeapon
      );
      const badge = el.querySelector('.wc-slot-badge') as HTMLElement | null;
      if (badge) {
        badge.classList.remove('slot-1', 'slot-2');
        if (wid === slot0Weapon) {
          badge.textContent = 'اسلات ۱';
          badge.classList.add('slot-1');
        } else if (wid === slot1Weapon) {
          badge.textContent = 'اسلات ۲';
          badge.classList.add('slot-2');
        } else {
          badge.textContent = '';
        }
      }
    });
    this.root.querySelectorAll('[data-melee]').forEach((el) => {
      const mid = (el as HTMLElement).dataset.melee as MeleeId;
      el.classList.toggle('active', mid === this.engine.selectedMelee);
    });
    this.renderHudWeaponSlots();

    this.root.querySelectorAll('[data-skin]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.skin === this.engine.selectedSkin);
    });
    this.root.querySelectorAll('[data-map]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.map === this.engine.selectedMap);
    });
    this.root.querySelectorAll('[data-mode]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.mode === this.engine.selectedMode);
    });
    this.root.querySelectorAll('[data-diff]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.diff === this.engine.settings.botDifficulty);
    });

    // Sync Main Lobby bottom summary cards
    this.q('#lobby-loadout-summary').textContent =
      `${WEAPONS[slot0Weapon].name} · ${WEAPONS[slot1Weapon].name} · ${MELEES[this.engine.selectedMelee].name}`;
    this.q('#lobby-skin-summary').textContent = `اسکین: ${SKINS[this.engine.selectedSkin].nameFa}`;
    const activeMap = MAPS[this.engine.selectedMap];
    this.q('#lobby-map-summary').textContent = activeMap.nameEn;
    this.q('#lobby-map-sub').textContent = `${activeMap.nameFa} • ${activeMap.subtitleFa}`;
    this.q('#lobby-mode-summary').textContent = GAME_MODES[this.engine.selectedMode].nameFa;
    this.q('#lobby-diff-summary').textContent =
      `سختی ربات: ${BOT_DIFFICULTY_CONFIGS[this.engine.settings.botDifficulty].nameFa}`;

    const previewHeader = this.q('#loadout-preview-header');
    const statsBox = this.q('#weapon-stats-box');
    const bar = (label: string, val: number, isMythic = false) => `
      <div class="stat-row">
        <span class="stat-lbl">${label}</span>
        <div class="stat-track"><div class="stat-fill ${isMythic ? 'mythic-fill' : ''}" style="width:${val}%"></div></div>
        <span class="stat-val">${val}</span>
      </div>
    `;
    if (this.engine.lobbyShowcaseMode === 'melee') {
      const m = MELEES[this.engine.selectedMelee];
      previewHeader.innerHTML = `
        <span class="lph-tag melee">MELEE • اسلات ۳</span>
        <div class="lph-name">${m.nameFa}</div>
      `;
      statsBox.innerHTML = `
        <div class="ws-desc">${m.descriptionFa} — <strong class="accent-gold">برد دقیق: ${m.reach.toFixed(2)} متر</strong></div>
        ${bar('قدرت ضربه', m.stats.damage)}
        ${bar('سرعت حمله', m.stats.speed)}
        ${bar('برد تماس', m.stats.reach)}
        ${bar('سرعت حرکت', m.stats.mobility)}
      `;
    } else {
      const w = WEAPONS[this.engine.selectedWeapon];
      const isMythic = w.rarity === 'mythic';
      previewHeader.innerHTML = `
        <span class="lph-tag ${isMythic ? 'mythic' : ''}">${isMythic ? '💎 MYTHIC TIER' : w.categoryFa}</span>
        <div class="lph-name">${w.name}</div>
      `;
      const mythicPerk = isMythic
        ? `<div class="mythic-perk-box">💎 <strong>افکت انحصاری متیک:</strong> گلوله‌های پلاسمای بنفش-فیروزه‌ای، صدای شلیک فضایی و خرد شدن کامل دشمنان به تکه‌های الماس درخشان پس از کیل!</div>`
        : '';
      statsBox.innerHTML = `
        <div class="ws-desc">${w.descriptionFa}</div>
        ${mythicPerk}
        ${bar('قدرت تخریب', w.stats.damage, isMythic)}
        ${bar('نرخ شلیک', w.stats.fireRate, isMythic)}
        ${bar('دقت تیر', w.stats.accuracy, isMythic)}
        ${bar('تحرک', w.stats.mobility, isMythic)}
      `;
    }
  }

  public setPhase(phase: GamePhase): void {
    const isLobby = phase === 'lobby';
    this.lobbyEl.classList.toggle('hidden', !isLobby);
    if (!isLobby) {
      this.loadoutEl.classList.add('hidden');
      this.mapModalEl.classList.add('hidden');
      this.modeModalEl.classList.add('hidden');
    } else {
      this.loadoutEl.classList.add('hidden');
      this.syncLobbySelection();
    }
    this.hudEl.classList.toggle('hidden', phase !== 'playing');
    this.pauseEl.classList.toggle('hidden', phase !== 'paused');
    this.gameoverEl.classList.toggle('hidden', phase !== 'gameover');
    this.syncMuteButtons();
    if (phase === 'playing') {
      this.renderHudWeaponSlots();
      this.applyHudLayout(this.engine.getHudLayout());
    }
    if (phase === 'playing' || phase === 'gameover') {
      this.settingsEl.classList.add('hidden');
      this.layoutEditorEl.classList.add('hidden');
    }
    if (phase !== 'playing') {
      this.clearTouchState?.();
      this.scoreboardEl.classList.add('hidden');
      this.scopeOverlayEl.classList.add('hidden');
    }
  }

  public toggleScoreboard(visible: boolean): void {
    if (this.engine.phase !== 'playing') return;
    this.scoreboardEl.classList.toggle('hidden', !visible);
    if (visible && this.lastHud) {
      this.renderScoreboard(this.q('#scoreboard-body'), this.lastHud);
    }
  }

  public triggerHitmarker(headshot: boolean, killed: boolean): void {
    this.hitmarkerEl.classList.remove('hidden', 'headshot', 'kill');
    if (headshot) this.hitmarkerEl.classList.add('headshot');
    if (killed) this.hitmarkerEl.classList.add('kill');
    this.hitmarkerTimer = 0.16;
  }

  public triggerDamageFlash(): void {
    this.damageFlashEl.classList.remove('hidden');
    this.damageFlashTimer = 0.25;
  }

  public triggerKillCallout(label: string, points: number, headshot: boolean): void {
    const ptsMarkup = points > 0 ? ` <span class="co-pts">+${points}</span>` : '';
    this.calloutEl.innerHTML = `<span class="${headshot ? 'co-gold' : ''}">${label}</span>${ptsMarkup}`;
    this.calloutEl.classList.remove('hidden');
    this.calloutTimer = 2.0;
  }

  public showMatchEnd(victory: boolean, hud: HudSnapshot): void {
    const banner = this.q('#gameover-banner');
    banner.textContent = victory ? 'VICTORY • پیروزی در نبرد' : 'DEFEAT • پایان مسابقه';
    banner.className = `gameover-banner ${victory ? 'win' : 'loss'}`;

    this.q('#gameover-sub').textContent = `امتیاز شما: ${hud.playerKills} کیل / ${hud.playerDeaths} مرگ`;
    this.renderScoreboard(this.q('#gameover-board'), hud);
  }

  private renderScoreboard(container: HTMLElement, hud: HudSnapshot): void {
    const rows = hud.scoreboard
      .map((entry, idx) => {
        const kd = entry.deaths === 0 ? entry.kills.toFixed(1) : (entry.kills / entry.deaths).toFixed(2);
        const teamClass = entry.team === 'blue' ? 'sb-blue' : entry.team === 'red' ? 'sb-red' : 'sb-ffa';
        return `
          <div class="sb-row ${entry.isPlayer ? 'sb-me' : ''} ${teamClass}">
            <span class="sb-rank">#${idx + 1}</span>
            <span class="sb-name">${entry.name}</span>
            <span class="sb-num">${entry.kills}</span>
            <span class="sb-num">${entry.deaths}</span>
            <span class="sb-num">${kd}</span>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="sb-head">
        <span>#</span>
        <span>بازیکن</span>
        <span>K</span>
        <span>D</span>
        <span>K/D</span>
      </div>
      ${rows}
    `;
  }

  public updateHud(hud: HudSnapshot): void {
    this.lastHud = hud;

    const mins = Math.floor(hud.timeRemaining / 60);
    const secs = Math.floor(hud.timeRemaining % 60);
    this.timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.fpsBadgeEl.textContent = `${hud.currentFps} FPS`;

    this.blueScoreEl.textContent = String(hud.blueScore);
    this.redScoreEl.textContent = String(hud.redScore);
    this.blueBarEl.style.width = `${Math.min(100, (hud.blueScore / hud.targetScore) * 100)}%`;
    this.redBarEl.style.width = `${Math.min(100, (hud.redScore / hud.targetScore) * 100)}%`;
    this.targetTextEl.textContent = `TARGET: ${hud.targetScore}`;

    // Ammo / Melee Reach / Medkit & Health
    if (hud.isMedkitEquipped) {
      this.ammoMagEl.textContent = String(hud.medkitCount);
      this.ammoMagEl.classList.remove('low-ammo');
      this.ammoResEl.textContent = 'MEDKIT';
    } else if (hud.isMeleeEquipped) {
      this.ammoMagEl.textContent = '∞';
      this.ammoMagEl.classList.remove('low-ammo');
      this.ammoResEl.textContent = `${hud.meleeReachMeters.toFixed(2)}m`;
    } else {
      this.ammoMagEl.textContent = String(hud.ammoInMag);
      this.ammoMagEl.classList.toggle(
        'low-ammo',
        hud.ammoInMag <= Math.ceil(WEAPONS[hud.activeWeapon].magSize * 0.25)
      );
      this.ammoResEl.textContent = String(hud.ammoReserve);
    }

    this.reloadBarWrap.classList.toggle(
      'hidden',
      hud.isMeleeEquipped || hud.isMedkitEquipped || !hud.isReloading
    );
    if (!hud.isMeleeEquipped && !hud.isMedkitEquipped && hud.isReloading) {
      this.reloadBarFill.style.width = `${Math.round(hud.reloadProgress * 100)}%`;
    }

    this.hpTextEl.textContent = String(Math.ceil(hud.health));
    const hpPct = Math.max(0, (hud.health / hud.maxHealth) * 100);
    this.hpBarFill.style.width = `${hpPct}%`;
    this.hpBarFill.classList.toggle('hp-low', hpPct < 35);

    // Medkit Slot 4 & Floating Heal / Interact Buttons
    if (this.hudMedkitSlotBtn) {
      this.hudMedkitSlotBtn.classList.toggle('hidden', hud.medkitCount <= 0);
    }
    if (this.hudMedkitCountEl) {
      this.hudMedkitCountEl.textContent = `×${hud.medkitCount}`;
    }

    const showHealBtn = hud.isMedkitEquipped && hud.medkitCount > 0 && !hud.isDead;
    this.hudHealBtn.classList.toggle('hidden', !showHealBtn);
    if (showHealBtn) {
      this.hudHealBtn.classList.toggle('healing', hud.isHealing);
      this.hudHealLabelEl.textContent = hud.isHealing
        ? 'در حال پانسمان...'
        : `افزایش HP (+${MEDKIT_HEAL_AMOUNT})`;
      this.hudHealProgressEl.style.width = `${Math.round(hud.healProgress * 100)}%`;
    }

    const showInteract = Boolean(hud.nearbyInteractPrompt) && !hud.isDead;
    this.hudInteractBtn.classList.toggle('hidden', !showInteract);
    if (showInteract && hud.nearbyInteractPrompt) {
      this.hudInteractTextEl.textContent = hud.nearbyInteractPrompt;
      this.hudInteractBtn.classList.toggle('is-crate', hud.nearbyInteractKind === 'crate');
    }

    // Weapon slots active indicator & touch action highlights
    this.root.querySelectorAll('.hud-slot').forEach((el) => {
      el.classList.toggle('active', Number((el as HTMLElement).dataset.slotIndex) === hud.activeSlot);
    });
    this.touchAdsBtn.classList.toggle('active', hud.isAds);
    this.touchAdsBtn.textContent = hud.isMeleeEquipped
      ? 'HEAVY'
      : hud.isMedkitEquipped
        ? '—'
        : 'ADS';
    this.touchFireLabelEl.textContent = hud.isMedkitEquipped
      ? 'HEAL'
      : hud.isMeleeEquipped
        ? 'SLASH'
        : 'FIRE';
    this.touchSlideBtn.classList.toggle('active', hud.isSliding);

    // Crosshair vs Smooth Sniper Scope Transition
    const isSniper =
      !hud.isMeleeEquipped && !hud.isMedkitEquipped && WEAPONS[hud.activeWeapon].isSniperScope;
    const scopeAlpha =
      isSniper && !hud.isDead ? Math.min(1, Math.max(0, (hud.adsBlend - 0.42) / 0.48)) : 0;
    const showScope = scopeAlpha > 0.01;
    this.scopeOverlayEl.classList.toggle('hidden', !showScope);
    if (showScope) {
      this.scopeOverlayEl.style.opacity = scopeAlpha.toFixed(3);
      this.scopeRingEl.style.transform = `scale(${(1.32 - 0.32 * scopeAlpha).toFixed(3)})`;
    }
    this.crosshairEl.classList.toggle('hidden', hud.isDead || scopeAlpha >= 0.92);
    if (!hud.isDead && scopeAlpha < 0.92) {
      this.crosshairEl.style.opacity = isSniper
        ? Math.max(0, 1 - hud.adsBlend * 1.45).toFixed(3)
        : '1';
    }
    this.crosshairEl.style.setProperty('--spread', `${hud.crosshairSpread}px`);

    // Pointer lock prompt (desktop only)
    const showLockHint = !this.touchEnabled && !hud.pointerLocked && !hud.isDead;
    this.lockPromptEl.classList.toggle('hidden', !showLockHint);

    // Respawn overlay
    this.respawnOverlayEl.classList.toggle('hidden', !hud.isDead);
    if (hud.isDead) {
      this.respawnTimeEl.textContent = hud.respawnTimer.toFixed(1);
    }

    // Kill Feed (cached signature check prevents unnecessary DOM thrash)
    const kfKey = hud.killFeed.map((k) => k.id).join(',');
    if (kfKey !== this.lastKillFeedKey) {
      this.lastKillFeedKey = kfKey;
      this.killFeedEl.innerHTML = hud.killFeed
        .map((kf) => {
          const kCls = kf.killerTeam === 'blue' ? 'kf-blue' : kf.killerTeam === 'red' ? 'kf-red' : 'kf-gold';
          const vCls = kf.victimTeam === 'blue' ? 'kf-blue' : kf.victimTeam === 'red' ? 'kf-red' : 'kf-gold';
          const weaponName =
            kf.weaponId in WEAPONS
              ? WEAPONS[kf.weaponId as WeaponId].name
              : MELEES[kf.weaponId as MeleeId].name;
          return `
            <div class="kf-row">
              <span class="${kCls}">${kf.killerName}</span>
              <span class="kf-gun">${weaponName}${kf.headshot ? ' 🎯' : ''}</span>
              <span class="${vCls}">${kf.victimName}</span>
            </div>
          `;
        })
        .join('');
    }

    this.drawRadar(hud);
  }

  private drawRadar(hud: HudSnapshot): void {
    const ctx = this.radarCtx;
    const size = 144;
    const half = size / 2;
    const scale = 2.0; // pixels per meter

    ctx.clearRect(0, 0, size, size);

    // Background tactical grid
    ctx.fillStyle = 'rgba(10, 16, 26, 0.88)';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, 32, 0, Math.PI * 2);
    ctx.arc(half, half, 58, 0, Math.PI * 2);
    ctx.moveTo(half, 0);
    ctx.lineTo(half, size);
    ctx.moveTo(0, half);
    ctx.lineTo(size, half);
    ctx.stroke();

    // Rotate entities relative to player yaw so "up" is player forward!
    const cos = Math.cos(hud.playerPos.yaw);
    const sin = Math.sin(hud.playerPos.yaw);

    for (const ent of hud.radarEntities) {
      const dx = ent.x - hud.playerPos.x;
      const dz = ent.z - hud.playerPos.z;
      const rx = (dx * cos - dz * sin) * scale;
      const ry = (dx * sin + dz * cos) * scale;

      // Clamp to radar circle radius
      const dist = Math.hypot(rx, ry);
      const maxR = half - 10;
      const cx = half + (dist > maxR ? (rx / dist) * maxR : rx);
      const cy = half + (dist > maxR ? (ry / dist) * maxR : ry);

      ctx.fillStyle = ent.isFriendly ? '#38bdf8' : '#ff3b47';
      ctx.beginPath();
      ctx.arc(cx, cy, ent.isFriendly ? 4.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Air-Drop Supply Crate Markers (golden-orange diamond + pulse ring)
    const pulse = (Math.sin(performance.now() * 0.006) + 1) * 0.5;
    for (const drop of hud.supplyDropsOnRadar) {
      if (drop.state === 'opened') continue;
      const dx = drop.x - hud.playerPos.x;
      const dz = drop.z - hud.playerPos.z;
      const rx = (dx * cos - dz * sin) * scale;
      const ry = (dx * sin + dz * cos) * scale;
      const dist = Math.hypot(rx, ry);
      const maxR = half - 10;
      const cx = half + (dist > maxR ? (rx / dist) * maxR : rx);
      const cy = half + (dist > maxR ? (ry / dist) * maxR : ry);

      ctx.strokeStyle = drop.state === 'falling' ? 'rgba(245, 158, 11, 0.7)' : 'rgba(255, 208, 38, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5 + pulse * 3.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = drop.state === 'falling' ? '#f59e0b' : '#ffd026';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx + 5, cy);
      ctx.lineTo(cx, cy + 5);
      ctx.lineTo(cx - 5, cy);
      ctx.closePath();
      ctx.fill();
    }

    // Center Player Gold Chevron
    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.moveTo(half, half - 7);
    ctx.lineTo(half + 5.5, half + 5.5);
    ctx.lineTo(half, half + 2.5);
    ctx.lineTo(half - 5.5, half + 5.5);
    ctx.closePath();
    ctx.fill();
  }

  private bindTouchControls(): void {
    const stickZone = this.q('#touch-stick-zone');
    const stickKnob = this.q('#touch-stick-knob');
    const lookZone = this.q('#touch-look-zone');

    // Global multi-touch active pointer registry keyed by Touch.identifier so
    // fast pro combos (Slide -> Jump -> Shoot -> Turn) never drop camera rotation
    // or get stuck when a finger slides outside a button!
    interface TrackedTouch {
      kind: 'stick' | 'look' | 'action';
      lastX: number;
      lastY: number;
      allowLook: boolean;
      onEnd?: () => void;
    }
    const activeTouches = new Map<number, TrackedTouch>();
    let stickOriginX = 0;
    let stickOriginY = 0;

    this.clearTouchState = () => {
      for (const tracked of activeTouches.values()) {
        tracked.onEnd?.();
      }
      activeTouches.clear();
      stickKnob.style.transform = 'translate(0px, 0px)';
      this.engine.setTouchMove(0, 0);
      this.engine.setTouchFire(false);
    };

    stickZone.addEventListener(
      'touchstart',
      (e) => {
        if (this.engine.phase !== 'playing') return;
        e.preventDefault();
        e.stopPropagation();
        for (const entry of activeTouches.values()) {
          if (entry.kind === 'stick') return;
        }
        const t = e.changedTouches[0];
        if (!t) return;
        const rect = stickZone.getBoundingClientRect();
        stickOriginX = rect.left + rect.width / 2;
        stickOriginY = rect.top + rect.height / 2;
        activeTouches.set(t.identifier, {
          kind: 'stick',
          lastX: t.clientX,
          lastY: t.clientY,
          allowLook: false,
          onEnd: () => {
            stickKnob.style.transform = 'translate(0px, 0px)';
            this.engine.setTouchMove(0, 0);
          },
        });
      },
      { passive: false }
    );

    // Full-screen Touch Look Zone (behind HUD buttons, allows aiming anywhere on screen)
    lookZone.addEventListener(
      'touchstart',
      (e) => {
        if (e.target !== lookZone || this.engine.phase !== 'playing') return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (!t || activeTouches.has(t.identifier)) continue;
          activeTouches.set(t.identifier, {
            kind: 'look',
            lastX: t.clientX,
            lastY: t.clientY,
            allowLook: true,
          });
          break;
        }
      },
      { passive: false }
    );

    // Fire Button: hold to shoot + seamless camera aiming from same thumb
    const fireBtn = this.q('#tbtn-fire');
    fireBtn.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();
        this.engine.setTouchFire(true);
        const t = e.changedTouches[0];
        if (t && !activeTouches.has(t.identifier)) {
          activeTouches.set(t.identifier, {
            kind: 'action',
            lastX: t.clientX,
            lastY: t.clientY,
            allowLook: true,
            onEnd: () => {
              this.engine.setTouchFire(false);
            },
          });
        }
      },
      { passive: false }
    );

    // Simultaneous Action Buttons: instant activation + camera look-drag support on ALL pro actions!
    let lastTouchTapTs = 0;
    const bindInstantAction = (
      selector: string,
      action: () => void,
      allowDragLook = true
    ) => {
      const btn = this.q(selector);
      btn.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          lastTouchTapTs = Date.now();
          this.engine.sound.unlock();
          const t = e.changedTouches[0];
          if (t && !activeTouches.has(t.identifier)) {
            activeTouches.set(t.identifier, {
              kind: 'action',
              lastX: t.clientX,
              lastY: t.clientY,
              allowLook: allowDragLook,
            });
          }
          action();
        },
        { passive: false }
      );

      // Mouse fallback when previewing touch HUD on desktop
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (Date.now() - lastTouchTapTs < 450) return;
        action();
      });
    };

    bindInstantAction('#tbtn-ads', () => this.engine.toggleTouchAds(), true);
    bindInstantAction('#tbtn-jump', () => this.engine.triggerJump(), true);
    bindInstantAction('#tbtn-crouch', () => this.engine.triggerCrouchOrSlide(), true);
    bindInstantAction('#tbtn-reload', () => this.engine.triggerReload(), true);

    // Track all active touches on window so fingers dragging off buttons keep aiming cleanly
    window.addEventListener(
      'touchmove',
      (e) => {
        if (activeTouches.size === 0 || this.engine.phase !== 'playing') return;
        let handled = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          const tracked = activeTouches.get(t.identifier);
          if (!tracked) continue;
          handled = true;
          if (tracked.kind === 'stick') {
            const maxR = 46;
            let dx = t.clientX - stickOriginX;
            let dy = t.clientY - stickOriginY;
            const dist = Math.hypot(dx, dy);
            if (dist > maxR) {
              dx = (dx / dist) * maxR;
              dy = (dy / dist) * maxR;
            }
            stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
            this.engine.setTouchMove(dx / maxR, dy / maxR);
          } else if (tracked.allowLook) {
            const dx = t.clientX - tracked.lastX;
            const dy = t.clientY - tracked.lastY;
            tracked.lastX = t.clientX;
            tracked.lastY = t.clientY;
            this.engine.addTouchLook(dx, dy);
          }
        }
        if (handled) e.preventDefault();
      },
      { passive: false }
    );

    const endWindowTouches = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const tracked = activeTouches.get(t.identifier);
        if (!tracked) continue;
        activeTouches.delete(t.identifier);
        tracked.onEnd?.();
      }
    };
    window.addEventListener('touchend', endWindowTouches);
    window.addEventListener('touchcancel', endWindowTouches);
  }

  private startUiTimers(): void {
    let prev = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = (now - prev) / 1000;
      prev = now;

      if (this.hitmarkerTimer > 0) {
        this.hitmarkerTimer -= dt;
        if (this.hitmarkerTimer <= 0) this.hitmarkerEl.classList.add('hidden');
      }
      if (this.calloutTimer > 0) {
        this.calloutTimer -= dt;
        if (this.calloutTimer <= 0) this.calloutEl.classList.add('hidden');
      }
      if (this.damageFlashTimer > 0) {
        this.damageFlashTimer -= dt;
        if (this.damageFlashTimer <= 0) this.damageFlashEl.classList.add('hidden');
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
