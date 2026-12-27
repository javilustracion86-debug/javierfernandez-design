const $ = id => document.getElementById(id);
const escena = $('escena'), ranura = $('ranura');
const MARGEN = 50;          // a cuántos píxeles de la ranura empieza el resplandor
let dentro = null;          // cartucho que está metido en la consola
let espera = [];            // temporizadores pendientes
let escala = 1;

/* 1. Escalar la escena.
   Horizontal: la zona segura (1530x1088 del lienzo) siempre cabe y el fondo cubre el resto.
   Vertical: caben la tele, los cartuchos y la consola (1120 de ancho). */
function ajustar() {
  const w = innerWidth, h = innerHeight;
  escala = w > h
    ? Math.max(Math.min(w / 1530, h / 1088), w / 2720)
    : Math.min(w / 1120, h / 1200);
  escena.style.setProperty('--s', escala);
  escena.style.setProperty('--z', Math.max(w / 745, h / 570) * 1.1);
}
ajustar();
addEventListener('resize', ajustar);

/* 2. Día / noche: se cambia una clase y el nombre de cada imagen */
function ponerModo(dia) {
  document.body.classList.toggle('dia', dia);
  document.querySelectorAll('[data-img]').forEach(img => {
    img.src = `assets/img/escena/${img.dataset.img}-${dia ? 'dia' : 'noche'}.webp`;
  });
  $('modo').textContent = dia ? 'Noche' : 'Día';
}
ponerModo(!matchMedia('(prefers-color-scheme: dark)').matches);
// Descargar el otro modo cuando la página ya está lista, para que el cambio sea inmediato
addEventListener('load', () => {
  const otro = document.body.classList.contains('dia') ? 'noche' : 'dia';
  document.querySelectorAll('[data-img]').forEach(img => {
    new Image().src = `assets/img/escena/${img.dataset.img}-${otro}.webp`;
  });
});
$('modo').addEventListener('click', () => ponerModo(!document.body.classList.contains('dia')));

/* 3. ¿Está el cartucho cerca de la ranura? Distancia entre dos rectángulos */
function cerca(cart) {
  const a = cart.getBoundingClientRect(), b = ranura.getBoundingClientRect();
  const dx = Math.max(b.left - a.right, a.left - b.right, 0);
  const dy = Math.max(b.top - a.bottom, a.top - b.bottom, 0);
  return Math.hypot(dx, dy) <= MARGEN * escala;
}

/* 4. Insertar, hacer zoom y volver */
function pantalla(nombre) {
  $('presentacion').hidden = !!nombre;
  $('carga').hidden = !nombre;
  if (nombre) $('cargaNombre').textContent = nombre;
}

function sacar() {
  espera.forEach(clearTimeout);
  escena.classList.remove('zoom');
  escena.inert = false;
  $('proyecto').classList.remove('abierto');
  if (dentro) { dentro.classList.remove('dentro'); dentro.style.transform = ''; }
  dentro = null;
  pantalla(null);
}

function insertar(cart) {
  sacar();
  dentro = cart;
  // Cuánto hay que mover el cartucho desde su sitio hasta la ranura
  cart.style.setProperty('--x', (ranura.offsetLeft + ranura.offsetWidth / 2 - cart.offsetLeft - cart.offsetWidth / 2) + 'px');
  cart.style.setProperty('--y', (ranura.offsetTop + 6 - cart.offsetTop - cart.offsetHeight * .6) + 'px');
  cart.style.transform = '';
  cart.classList.add('dentro');
  pantalla(cart.dataset.nombre);
  espera = [
    setTimeout(() => {                       // primero se ve el acople...
      escena.classList.add('zoom');          // ...luego el zoom...
      escena.inert = true;
    }, 700),
    setTimeout(() => {                       // ...y por último el proyecto
      $('nombre').textContent = cart.dataset.nombre;
      $('proyecto').classList.add('abierto');
      $('volver').focus();
    }, 1500)
  ];
}

$('volver').addEventListener('click', sacar);
addEventListener('keydown', e => { if (e.key === 'Escape') sacar(); });

/* 5. Arrastrar con Pointer Events (ratón y dedo) */
document.querySelectorAll('.cart').forEach(cart => {
  let origen = null, movido = false;

  cart.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (dentro === cart) sacar();
    origen = { x: e.clientX, y: e.clientY };
    movido = false;
    cart.setPointerCapture(e.pointerId);
  });

  cart.addEventListener('pointermove', e => {
    if (!origen) return;
    const x = e.clientX - origen.x, y = e.clientY - origen.y;
    if (!movido && Math.hypot(x, y) < 6) return;   // un temblor no es un arrastre
    movido = true;
    cart.classList.add('cogido');
    cart.style.transform = `translate(${x / escala}px, ${y / escala}px) scale(1.1)`;
    escena.classList.toggle('lista', cerca(cart));
  });

  function soltar(e) {
    if (!origen) return;
    origen = null;
    const encaja = e.type === 'pointerup' && (!movido || cerca(cart));
    cart.classList.remove('cogido');
    escena.classList.remove('lista');
    if (encaja) insertar(cart); else cart.style.transform = '';
  }
  cart.addEventListener('pointerup', soltar);
  cart.addEventListener('pointercancel', soltar);
  cart.addEventListener('click', e => { if (e.detail === 0) insertar(cart); });  // teclado
});
