import type { GameState } from '../systems/model';
import { heightAt, riverX } from '../world/elevation';
export function drawMap(canvas: HTMLCanvasElement, state: GameState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  const px = (x: number) => (x + 145) / 290 * w;
  const py = (z: number) => h - (z + 72) / 527 * h;
  ctx.fillStyle = '#182b34'; ctx.fillRect(0, 0, w, h);
  const cols = 100, rows = 170, values = new Float32Array((cols + 1) * (rows + 1));
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++)
    values[j * (cols + 1) + i] = heightAt(-145 + i / cols * 290, 455 - j / rows * 527);
  ctx.lineWidth = .7;
  for (let level = -5; level <= 180; level += 4) {
    ctx.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const v = [values[a], values[a + 1], values[a + cols + 2], values[a + cols + 1]];
      const corners = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]], hits: number[][] = [];
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        if ((v[k] < level) === (v[n] < level)) continue;
        const t = (level - v[k]) / (v[n] - v[k]);
        hits.push([(corners[k][0] + (corners[n][0] - corners[k][0]) * t) * w / cols,
          (corners[k][1] + (corners[n][1] - corners[k][1]) * t) * h / rows]);
      }
      for (let k = 0; k + 1 < hits.length; k += 2) { ctx.moveTo(hits[k][0], hits[k][1]); ctx.lineTo(hits[k+1][0], hits[k+1][1]); }
    }
    ctx.strokeStyle = (level + 5) % 20 === 0 ? '#78929c' : '#405b66'; ctx.stroke();
  }
  ctx.beginPath();
  for (let z = -72; z <= 455; z += 3) {
    if (z === -72) ctx.moveTo(px(riverX(z)), py(z)); else ctx.lineTo(px(riverX(z)), py(z));
  }
  ctx.strokeStyle = '#729fb4'; ctx.lineWidth = 5; ctx.stroke();
  ctx.font = '13px Consolas, monospace'; ctx.fillStyle = '#dce8ec';
  for (const [x,z,label] of [[-12,-29,'BASE'],[-55,132,'SHELTER'],[26,237,'STATION'],[75,337,'RELAY']] as const) {
    ctx.fillStyle = '#c1d3d9'; ctx.fillRect(px(x)-3, py(z)-3, 6, 6);
    ctx.fillText(label, px(x)+7, py(z)-6);
  }
  ctx.save(); ctx.translate(px(state.position.x), py(state.position.z)); ctx.rotate(state.yaw);
  ctx.beginPath(); ctx.moveTo(0,-12); ctx.lineTo(7,8); ctx.lineTo(0,5); ctx.lineTo(-7,8); ctx.closePath();
  ctx.fillStyle = '#f3a45d'; ctx.fill(); ctx.restore();
}
