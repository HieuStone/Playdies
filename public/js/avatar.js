// Nhân vật của bé = hình nền (Twemoji) + các lớp trang trí xếp chồng. Vị trí từng lớp nằm trong css/shop.css (.av-<slot>).
let items = new Map();
export const setShopItems = shop => { items = new Map(shop.items.map(i => [i.id, i])); };
export const itemById = id => items.get(id);

const ORDER = ['bg', 'base', 'pet', 'neck', 'face', 'hat', 'held'];
const layer = (slot, code) => `<img class="av-l av-${slot}" src="img/tw/${code}.svg" alt="" draggable="false">`;

// baseCode: mã Twemoji của nhân vật nền; equipped: {slot: itemId}; size: số (px) hoặc chuỗi CSS (vd '1.5em'); bỏ trống = theo cỡ chữ xung quanh.
export function avatarHtml(baseCode, equipped = {}, { size } = {}) {
  const parts = ORDER.map(slot => {
    if (slot === 'base') return layer('base', baseCode);
    const it = items.get(equipped?.[slot]);
    return it && it.slot === slot ? layer(slot, it.img) : '';
  }).join('');
  const st = size ? ` style="font-size:${typeof size === 'number' ? size + 'px' : size}"` : '';
  return `<span class="av-wrap"${st}>${parts}</span>`;
}
