import { boot, card } from '../ui.js';

const EMO = { floral: '🌸', fresh: '🍋', gourmand: '🍦', woody: '🪵', spicy: '🔥' };
const HERO_IMG = { 'her-era': 'gelato', 'his-era': 'drift', 'more-moods': 'snacc', prive: 'brainrot' };

const { cat } = await boot('home');

document.querySelector('[data-vibes]').innerHTML = Object.entries(cat.vibes).map(([k, v]) => `
  <a class="vibe" href="shop.html?v=${k}"><div class="stamp"><div class="in">
    <div class="emo" aria-hidden="true">${EMO[k]}</div><b>${v.name}</b><small>${v.words.join(' · ')}</small>
  </div></div></a>`).join('');

document.querySelector('[data-best]').innerHTML = cat.products.filter(p => p.bestseller).slice(0, 8).map(p => card(p)).join('');

document.querySelector('[data-colls]').innerHTML = Object.entries(cat.collections).map(([k, c]) => `
  <a class="coll-tile ${k}" href="shop.html?c=${k}">
    <div><h3>${c.name}</h3><p>${c.tagline}</p></div>
    <span class="go">${cat.products.filter(p => p.collection === k).length} scents →</span>
    <img src="assets/img/products/${HERO_IMG[k]}.webp" alt="" loading="lazy">
  </a>`).join('');
