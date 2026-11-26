import { GameEngine } from './game/GameEngine';
import { UIManager } from './ui/UIManager';

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('app');
  if (!root) return;

  const canvasMount = document.createElement('div');
  canvasMount.id = 'canvas-mount';
  root.appendChild(canvasMount);

  const uiMount = document.createElement('div');
  uiMount.id = 'ui-mount';
  root.appendChild(uiMount);

  let ui: UIManager;

  const engine = new GameEngine(canvasMount, {
    onHudUpdate: (hud) => ui?.updateHud(hud),
    onHitmarker: (headshot, killed) => ui?.triggerHitmarker(headshot, killed),
    onDamageFlash: () => ui?.triggerDamageFlash(),
    onKillCallout: (label, points, headshot) => ui?.triggerKillCallout(label, points, headshot),
    onPhaseChange: (phase) => ui?.setPhase(phase),
    onMatchEnd: (victory, snap) => ui?.showMatchEnd(victory, snap),
    onScoreboardToggle: (visible) => ui?.toggleScoreboard(visible),
    onLoadoutChanged: () => ui?.refreshWeaponSlots(),
  });

  ui = new UIManager(uiMount, engine);
});
