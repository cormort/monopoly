// 平面棋盤：電腦測試版（網址加 ?test）用它代替 scene.js，不載入 3D
{
const el = document.createElement('div'); el.id = 'flat'; document.getElementById('gl').replaceWith(el);
const at = i => { const G = SIDE + 1, s = Math.floor(i / SIDE), k = i % SIDE; return [[G, G - k], [G - k, 1], [1, k + 1], [k + 1, G]][s]; }; // [列, 欄]，走向和 3D 棋盤一樣：起點在右下，往左走
const dot = (p, i) => `<i style="--o:${PLAYER[i]}">${i + 1}</i>`;
View.sync = S => {
  const on = S.phase !== 'lobby', num = n => n.toLocaleString('en-US');
  el.innerHTML = TILES.map((x, i) => {
    const o = on && S.own[i], [r, c] = at(i), pal = on && S.pal && S.pal.t === i && PALS[S.pal.k].name, god = on && S.god && S.god.t === i && GODS[S.god.k].name;
    return `<button data-t="${i}" class="${on && S.phase === 'play' && S.ps[S.turn].pos === i ? 'here' : ''}" style="grid-area:${r}/${c};--g:${x.g ? `var(--${x.g})` : '#cfe0df'};${o ? `--o:${PLAYER[o.by]}` : ''}">
      <b>${x.name}</b>${x.price ? `<small>${o ? (o.pawn ? '典當中' : num(rentOf(i))) : num(x.price)}</small>` : ''}${o && o.lv ? `<small class="lv">${o.lv === MAX_LV ? '飯店' : '■'.repeat(o.lv)}</small>` : ''}
      ${god ? `<em>${god}</em>` : ''}${pal ? `<em>${pal}</em>` : ''}${on && S.blocks[i] ? '<em>路障</em>' : ''}<span>${on ? S.ps.map((p, k) => p.pos === i && !p.out ? dot(p, k) : '').join('') : ''}</span></button>`;
  }).join('') + `<div><b>${MAPS[MAP].name}</b>${on ? `<p>${S.dice.map(n => `<i>${n}</i>`).join('')}</p>` : '<p>電腦測試版</p>'}</div>`;
};
el.onclick = e => { const b = e.target.closest('[data-t]'); if (b) View.onTile(+b.dataset.t); };
View.ready();
}
