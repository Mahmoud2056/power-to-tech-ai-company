const catalog = {
  cotton: { name: 'تيشيرت قطن', price: 349, sizes: ['S', 'M', 'L'] },
  hoodie: { name: 'هودي أوفر سايز', price: 699, sizes: ['M', 'L', 'XL'] },
};

const form = document.querySelector('#catalog');
const product = document.querySelector('#product');
const size = document.querySelector('#size');
const price = document.querySelector('#price');
const availability = document.querySelector('#availability');
const prepare = document.querySelector('#prepare');
const summary = document.querySelector('#summary');
const number = new Intl.NumberFormat('ar-EG');

function updateSelection() {
  const item = catalog[product.value];
  const inStock = item.sizes.includes(size.value);
  price.textContent = `${number.format(item.price)} ج.م`;
  availability.textContent = inStock ? 'المقاس متاح في الديمو.' : 'المقاس غير متاح للديمو ده. اختار مقاس تاني.';
  prepare.disabled = !inStock;
  summary.textContent = '';
}

form.addEventListener('change', updateSelection);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const item = catalog[product.value];
  if (!item.sizes.includes(size.value)) return;
  summary.textContent = `طلب استفسار تجريبي: ${item.name}، مقاس ${size.value}، ${number.format(item.price)} ج.م. مفيش دفع أو إرسال.`;
});
updateSelection();
