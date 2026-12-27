/* pulsar.js · Que se note cuando apretás un botón.
 *
 * Mismo archivo en todas las apps (copiarlo igual si se cambia). No depende de nada.
 * 1. Al tocar: el botón se hunde un poco y deja un anillo que se abre.
 * 2. Si el toque dispara un pedido al servidor (fetch) o manda un formulario,
 *    el botón muestra una ruedita y no se puede volver a apretar hasta que
 *    llega la respuesta (así no salen pedidos repetidos).
 * Para que un botón no muestre la ruedita: data-sin-carga.
 * Para que no se hunda ni haga el anillo (porque la app ya tiene su propio
 * efecto al tocar): data-sin-toque en el botón o en algo que lo contenga.
 * El panel de Automotora (.panel-v2-root) ya tiene el suyo.
 */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined' || window.__pulsar) return;
  window.__pulsar = true;

  var BOTONES = 'button, [role="button"], input[type="submit"], input[type="button"], a.btn, a.boton';
  var SIN_TOQUE = '[data-sin-toque], .panel-v2-root, [data-tocado]';
  var VENTANA_MS = 1000;   // un fetch que arranca hasta 1 s después del toque es de ese botón
  var MINIMO_MS = 350;     // la ruedita se ve al menos esto, para que se note
  var MAXIMO_MS = 20000;   // por las dudas, nunca queda trabado más que esto

  var css =
    // Hundirse al apretar (con :where para no pisar el estilo propio de cada app)
    ':where(button, [role="button"], input[type="submit"], input[type="button"], a.btn, a.boton){-webkit-tap-highlight-color:transparent}' +
    ':where(button, [role="button"], input[type="submit"], input[type="button"], a.btn, a.boton):where(:not(:disabled):not([aria-disabled="true"]):not([data-sin-toque] *):not(.panel-v2-root *)):active{transform:scale(.96);filter:brightness(.93);transition:transform .08s ease, filter .08s ease}' +
    // Anillo al tocar
    '[data-pulsar-toque]{animation:pulsar-anillo .45s ease-out}' +
    '@keyframes pulsar-anillo{0%{outline:2px solid var(--pulsar-c, currentColor);outline-offset:0}100%{outline:2px solid transparent;outline-offset:7px}}' +
    // Cargando: texto invisible (mantiene el tamaño) y ruedita en el medio
    '[data-pulsar-cargando]{pointer-events:none!important;cursor:progress!important;color:transparent!important}' +
    '[data-pulsar-cargando="r"]{position:relative!important}' +
    '[data-pulsar-cargando] > *{visibility:hidden}' +
    '[data-pulsar-cargando]::after{content:""!important;display:block!important;position:absolute!important;inset:auto!important;left:50%!important;top:50%!important;width:18px!important;height:18px!important;margin:-9px 0 0 -9px!important;border-radius:50%!important;border:2.5px solid var(--pulsar-tinta, currentColor)!important;border-right-color:transparent!important;background:none!important;opacity:1!important;transform:none;animation:pulsar-gira .7s linear infinite!important;visibility:visible!important;box-shadow:none!important}' +
    '@keyframes pulsar-gira{to{transform:rotate(360deg)}}' +
    '@media (prefers-reduced-motion: reduce){[data-pulsar-toque]{animation:none}[data-pulsar-cargando]::after{animation-duration:1.6s!important}}';

  function ponerEstilo() {
    if (document.getElementById('pulsar-estilo')) return;
    var s = document.createElement('style');
    s.id = 'pulsar-estilo';
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  ponerEstilo();

  // En iPhone, :active solo funciona si hay algún escuchador de toque
  document.addEventListener('touchstart', function () {}, { passive: true });

  function botonDe(el) {
    if (!el || !el.closest) return null;
    var b = el.closest(BOTONES);
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return null;
    if (b.closest('[data-cerrando]')) return null; // ventana que se está cerrando (copia sin vida)
    return b;
  }

  function colorVisible(c) {
    return c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
  }

  // 1. Anillo al tocar
  document.addEventListener('pointerdown', function (e) {
    var b = botonDe(e.target);
    if (!b || b.closest(SIN_TOQUE)) return;
    var est = getComputedStyle(b);
    // El anillo toma el color de fondo del botón; si no tiene, el del texto
    b.style.setProperty('--pulsar-c', colorVisible(est.backgroundColor) ? est.backgroundColor : est.color);
    b.removeAttribute('data-pulsar-toque');
    void b.offsetWidth; // reinicia la animación si se toca dos veces seguidas
    b.setAttribute('data-pulsar-toque', '');
    clearTimeout(b.__pulsarToque);
    b.__pulsarToque = setTimeout(function () { b.removeAttribute('data-pulsar-toque'); }, 500);
  }, true);

  // 2. Ruedita mientras espera
  var ultimo = null;
  var ultimoT = 0;

  function ocupar(b) {
    if (!b || !b.isConnected || b.hasAttribute('data-sin-carga')) return;
    b.__pulsarN = (b.__pulsarN || 0) + 1;
    if (b.__pulsarN > 1) return;
    b.__pulsarDesde = Date.now();
    var est = getComputedStyle(b);
    b.style.setProperty('--pulsar-tinta', est.color);
    b.setAttribute('data-pulsar-cargando', est.position === 'static' ? 'r' : '');
    b.setAttribute('aria-busy', 'true');
    clearTimeout(b.__pulsarMax);
    b.__pulsarMax = setTimeout(function () { liberar(b, true); }, MAXIMO_MS);
  }

  function liberar(b, todo) {
    if (!b || !b.__pulsarN) return;
    b.__pulsarN = todo ? 0 : b.__pulsarN - 1;
    if (b.__pulsarN > 0) return;
    var falta = MINIMO_MS - (Date.now() - (b.__pulsarDesde || 0));
    setTimeout(function () {
      if (b.__pulsarN > 0) return;
      clearTimeout(b.__pulsarMax);
      b.removeAttribute('data-pulsar-cargando');
      b.removeAttribute('aria-busy');
    }, Math.max(0, falta));
  }

  document.addEventListener('click', function (e) {
    var b = botonDe(e.target);
    if (b) { ultimo = b; ultimoT = Date.now(); }
  }, true);

  // Enter dentro de un formulario cuenta como apretar su botón de enviar
  document.addEventListener('submit', function (e) {
    var b = e.submitter || (e.target.querySelector && e.target.querySelector('button[type="submit"], button:not([type]), input[type="submit"]'));
    if (b) { ultimo = b; ultimoT = Date.now(); }
  }, true);

  // Formulario común (sin JavaScript que lo frene): la página se va a recargar
  window.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    var f = e.target;
    if (f && f.target && f.target !== '_self') return;
    var b = e.submitter || ultimo;
    if (b && f.contains(b)) ocupar(b);
  });

  // Al volver con "atrás", que no quede ninguna ruedita
  window.addEventListener('pageshow', function () {
    var l = document.querySelectorAll('[data-pulsar-cargando]');
    for (var i = 0; i < l.length; i++) liberar(l[i], true);
  });

  function botonReciente() {
    if (ultimo && Date.now() - ultimoT < VENTANA_MS && ultimo.isConnected) return ultimo;
    return null;
  }

  if (typeof window.fetch === 'function') {
    var fetchOriginal = window.fetch;
    window.fetch = function () {
      var p = fetchOriginal.apply(this, arguments);
      var b = botonReciente();
      if (b) {
        ocupar(b);
        p.then(function () { liberar(b); }, function () { liberar(b); });
      }
      return p;
    };
  }

  // Por si alguna app usa XMLHttpRequest
  if (typeof XMLHttpRequest === 'function') {
    var enviar = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function () {
      var b = botonReciente();
      if (b) {
        ocupar(b);
        this.addEventListener('loadend', function () { liberar(b); });
      }
      return enviar.apply(this, arguments);
    };
  }
})();
