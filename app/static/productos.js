// productos.js
// Script para cargar productos y categorías dinámicamente por AJAX.
// Todo el código está comentado para facilitar el estudio.

// Esperar a que el DOM esté listo
document.addEventListener('DOMContentLoaded', function () {
  console.log('productos.js loaded - DOMContentLoaded');
  const contCategorias = document.getElementById('categorias');
  const cont = document.getElementById('productos');
  // Si la página ha inyectado un fragmento de mantenimiento no cargar productos
  if (window._tiendaEnMantenimiento || document.querySelector('.seccion-productos .mantenimiento-card')) {
    console.log('Mantenimiento activo — abortando carga de productos.');
    return;
  }
  let seleccionado = ''; 
  let productosActuales = []; 
  let categoriasActuales = []; 
  let botones = [];

  // Función para verificar si el usuario está logueado
  async function verificarLogin() {
    try {
      const res = await fetch('autenticacion.php?accion=estado');
      const json = await res.json();
      return json.logueado || false;
    } catch (e) {
      console.error('Error verificando login:', e);
      return false;
    }
  } 

  // 🔥 FUNCIÓN GLOBAL PARA SCROLL ULTRA SUAVE
  function scrollSuaveHasta(destinoY, duracion = 1200) {
    const inicioY = window.scrollY;
    const diferencia = destinoY - inicioY;
    const inicioTiempo = performance.now();

    function animarScroll(tiempoActual) {
      const tiempoTranscurrido = tiempoActual - inicioTiempo;
      const progreso = Math.min(tiempoTranscurrido / duracion, 1);

      // Easing suave (easeOutCubic)
      const ease = 1 - Math.pow(1 - progreso, 3);

      window.scrollTo(0, inicioY + diferencia * ease);

      if (progreso < 1) {
        requestAnimationFrame(animarScroll);
      }
    }

    requestAnimationFrame(animarScroll);
  }

  // Cargar categorías dinámicamente desde la BD
  async function cargarCategorias() {
    try {
      const res = await fetch('/categorias');
      const json = await res.json();
      if (!json.exito) return;
      
      const categorias = json.categorias || [];
      const categoriasJSON = JSON.stringify(categorias);
      const actualesJSON = JSON.stringify(categoriasActuales);
      if (categoriasJSON === actualesJSON) return;
      
      categoriasActuales = categorias;
      contCategorias.innerHTML = '';
      
      // Botón "Ver todo"
      const btnTodo = document.createElement('button');
      btnTodo.className = 'cat-btn';
      btnTodo.dataset.categoria = '';
      btnTodo.textContent = 'Ver todo';
      contCategorias.appendChild(btnTodo);
      
      // Botones de cada categoría
      categorias.forEach(cat => {
        const btn = document.createElement('button');
        btn.className = 'cat-btn';
        btn.dataset.categoria = cat;
        btn.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);
        contCategorias.appendChild(btn);
      });
      
      // Actualizar array de botones y añadir eventos
      botones = Array.from(document.querySelectorAll('.cat-btn'));

      botones.forEach(b => {
        b.addEventListener('click', async () => {
          const cat = String(b.dataset.categoria || '').trim();

          // 🔥 SCROLL ULTRA SUAVE INMEDIATO
          const seccion = document.querySelector('.seccion-productos');
          const y = seccion.getBoundingClientRect().top + window.scrollY;
          scrollSuaveHasta(y, 2000); // 1200ms = suave y visible

          // 🔥 LUEGO CARGAR PRODUCTOS
          if (seleccionado === cat) {
            seleccionado = '';
            actualizarActivos();
            await cargar('', true);
          } else {
            seleccionado = cat;
            actualizarActivos();
            await cargar(cat, true);
          }
        });
      });

      actualizarActivos();
    } catch (e) {
      console.error('Error cargando categorías:', e);
    }
  }

  // Función para resaltar el botón activo
  function actualizarActivos(){
    botones.forEach(b => 
      b.classList.toggle('active', String(b.dataset.categoria||'') === seleccionado)
    );
  }

  // Cargar categorías al inicio
  cargarCategorias();
  
  // Al cargar la página, mostrar todos los productos
  console.log('Solicitando carga inicial de productos');
  cargar('', true);

  // Auto-actualización de productos cada 5 segundos
  setInterval(() => {
    cargar(seleccionado, false);
  }, 5000);
  
  // Auto-actualización de categorías cada 10 segundos
  setInterval(() => {
    cargarCategorias();
  }, 10000);

  // Función principal: carga productos por AJAX según la categoría
  async function cargar(categoria, mostrarCargando = true) {
    if (mostrarCargando) cont.innerHTML = '<div>Cargando...</div>';
    try {
      console.log('cargar() called, categoria=', categoria);
      const url = '/productos' + (categoria ? ('?categoria=' + encodeURIComponent(categoria)) : '');
      const res = await fetch(url);
      const json = await res.json();
      // Aceptar dos formatos: (1) API antigua -> { exito: true, productos: [...] }
      //                      (2) API nueva -> [ {...}, {...} ]
      console.log('Respuesta productos:', json);
      let productos = [];
      if (Array.isArray(json)) {
        productos = json;
      } else if (json && json.exito && Array.isArray(json.productos)) {
        productos = json.productos;
      } else {
        cont.innerHTML = '<div>Error: ' + (json && json.mensaje ? json.mensaje : 'sin datos') + '</div>';
        return;
      }
      if (!productos || !productos.length) {
        cont.innerHTML = '<div>No hay productos.</div>';
        productosActuales = [];
        return;
      }

      const productosJSON = JSON.stringify(productos);
      const actualesJSON = JSON.stringify(productosActuales);
      if (productosJSON === actualesJSON && !mostrarCargando) return;

      productosActuales = productos;
      cont.innerHTML = '';

      productos.forEach(p => {
        console.log('Renderizando producto', p.id_producto, p.nombre);
        const art = document.createElement('article');
        art.className = 'producto-card';
        art.dataset.idProducto = p.id_producto;

        const imgWrap = document.createElement('div');
        imgWrap.className = 'producto-img';
        const img = document.createElement('img');

        const originalUrl = String(p.url_imagen || '');
        // Normalizar URL original: evitar peticiones a /imagenes/... si las servimos desde /static
        let inicial = originalUrl || '';
        if (inicial.startsWith('/imagenes/')) {
          inicial = '/static' + inicial; // '/imagenes/x.jpg' -> '/static/imagenes/x.jpg'
        }
        if (inicial && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(inicial) && !inicial.startsWith('/')) {
          inicial = '/static/' + inicial;
        }
        // Guardar la URL 'original' normalizada para poder volver a ella desde hover
        const inicialNorm = inicial || '/static/imagenes/placeholder.png';
        img.dataset.orig = inicialNorm;
        img.src = encodeURI(inicialNorm);

        img.onerror = function(){
          if (!this.dataset._altTried) {
            this.dataset._altTried = '1';
            const parts = (this.dataset.orig || '').split('/');
            const basename = parts.length ? parts[parts.length - 1] : this.dataset.orig;
            if (basename) {
              this.src = encodeURI('/static/imagenes/' + basename);
              return;
            }
          }
          this.onerror = null;
          this.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
            '<rect width="100%" height="100%" fill="#f3f4f6"/>' +
            '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#9ca3af" font-family="Arial" font-size="18">Imagen no disponible</text>' +
            '</svg>'
          );
        };

        img.alt = p.nombre;
        img.loading = 'lazy';

        // Soporte para imagen de hover (si existe la columna `url_imagen_hover`)
        let hoverUrl = String(p.url_imagen_hover || '');
        // Normalizar hover igual que la original para que swapTo encuentre la imagen correcta
        if (hoverUrl.startsWith('/imagenes/')) {
          hoverUrl = '/static' + hoverUrl;
        }
        if (hoverUrl && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(hoverUrl) && !hoverUrl.startsWith('/')) {
          hoverUrl = '/static/' + hoverUrl;
        }
        img.dataset.hover = hoverUrl;

        // Preparar transición de opacidad para un fade suave cuando cambiamos `src`
        img.style.transition = 'opacity 600ms ease';
        img.style.webkitTransition = 'opacity 600ms ease';
        img.style.opacity = '1';

        // Normalizar una URL relativa a absoluta y aplicar encodeURI
        function normalizaUrl(u) {
          if (!u) return '';
          try {
            const encoded = encodeURI(String(u));
            return new URL(encoded, location.href).href;
          } catch (e) {
            try { return encodeURI(String(u)); } catch (e2) { return String(u); }
          }
        }

        // Función segura para cambiar la imagen con preload y fade
        function swapTo(el, src) {
          if (!src) return;
          if (el.dataset._swapping === '1') return;

          const target = normalizaUrl(src);
          if (!target) return;

          // Si la URL absoluta ya es la que queremos, salir
          if (el.src === target) return;

          el.dataset._swapping = '1';
          el.style.opacity = '0';

          const tmp = new Image();
          tmp.onload = function () {
            el.src = target;
            requestAnimationFrame(() => { el.style.opacity = '1'; });
            delete el.dataset._swapping;
          };
          tmp.onerror = function () {
            el.style.opacity = '1';
            delete el.dataset._swapping;
          };
          tmp.src = target;
        }

        // Listeners: al entrar usar la imagen hover; al salir, volver a la original
        if (hoverUrl) {
          img.addEventListener('mouseenter', function () {
            swapTo(this, this.dataset.hover);
          });
          img.addEventListener('mouseleave', function () {
            swapTo(this, this.dataset.orig || '');
          });
        }

        imgWrap.appendChild(img);

        const nombre = document.createElement('h4'); 
        nombre.className = 'producto-nombre'; 
        nombre.textContent = p.nombre;

        const precio = document.createElement('div'); 
        precio.className = 'producto-precio'; 
        precio.textContent = Number(p.precio).toFixed(2) + ' €';

        const acciones = document.createElement('div');
        acciones.className = 'producto-acciones';
        
        const btn = document.createElement('button');
        btn.className = 'boton';
        btn.textContent = 'Añadir';
        acciones.appendChild(btn);

        // Contenedor para tallas (oculto hasta que se carguen)
        const tallasCont = document.createElement('div');
        tallasCont.className = 'producto-tallas';
        tallasCont.style.display = 'none';
        // El estilo visual se controla solo por CSS ahora
        acciones.appendChild(tallasCont);

        art.appendChild(imgWrap);
        art.appendChild(nombre);
        art.appendChild(precio);
        art.appendChild(acciones);
        cont.appendChild(art);

        // Handler: al pulsar 'Añadir' cargamos tallas (si no cargadas) y mostramos/ocultamos
        btn.addEventListener('click', async function () {
          console.log('🔵 Click en botón Añadir - Producto ID:', p.id_producto);
          console.log('🔵 Estado actual del contenedor de tallas:', tallasCont.style.display);
          
          try {
            // Si ya cargamos tallas antes, sólo toggle
            if (tallasCont.dataset.cargadas === '1') {
              console.log('🔵 Tallas ya cargadas, haciendo toggle');
              tallasCont.style.display = tallasCont.style.display === 'none' ? 'block' : 'none';
              console.log('🔵 Nuevo estado:', tallasCont.style.display);
              return;
            }

            console.log('🔵 Cargando tallas por primera vez...');
            tallasCont.innerHTML = 'Cargando tallas...';
            tallasCont.style.display = 'block';
            tallasCont.style.color = '#000';

            const url = 'autenticacion.php?accion=tallas&id_producto=' + encodeURIComponent(p.id_producto);
            console.log('🔵 URL de petición:', url);
            const res = await fetch(url);
            const json = await res.json();
            console.log('🔵 Respuesta del servidor:', json);
            
            if (!json.exito) {
              tallasCont.innerHTML = '<div style="color: red;">Error cargando tallas</div>';
              console.error('❌ Error tallas:', json.mensaje || json);
              return;
            }

            const tallas = json.tallas || [];
            console.log('🔵 Número de tallas recibidas:', tallas.length);
            
            // calcular stock total
            const total = tallas.reduce((s, t) => s + (Number(t.stock) || 0), 0);
            console.log('🔵 Stock total:', total);
            
            if (total <= 0) {
              // ocultar tarjeta si no hay stock en ninguna talla
              console.log('⚠️ Sin stock, ocultando tarjeta');
              art.style.display = 'none';
              return;
            }

            tallasCont.innerHTML = '';
            console.log('🔵 Creando botones de talla...');
            
            tallas.forEach(t => {
              const stock = Number(t.stock) || 0;
              console.log('  → Talla:', t.talla, 'Stock:', stock);
              
              const tbtn = document.createElement('button');
              tbtn.className = 'talla-btn';
              tbtn.textContent = t.talla + (stock > 0 ? ' (' + stock + ')' : ' (0)');
              tbtn.disabled = stock <= 0;
              tbtn.dataset.talla = t.talla;
              tbtn.dataset.stock = stock;
              tbtn.style.display = 'inline-block';

              tbtn.addEventListener('click', async function () {
                console.log('Seleccionada talla', this.dataset.talla, 'producto', p.id_producto);
                
                // Verificar si el usuario está logueado
                const logueado = await verificarLogin();
                if (!logueado) {
                  alert('Debes iniciar sesión para añadir productos al carrito');
                  return;
                }

                let s = Number(this.dataset.stock) || 0;
                if (s <= 0) return;
                
                // Añadir al carrito via AJAX
                try {
                  const formData = new FormData();
                  formData.append('id_producto', p.id_producto);
                  formData.append('talla', this.dataset.talla);
                  formData.append('cantidad', 1);
                  
                  const res = await fetch('autenticacion.php?accion=agregar_carrito', {
                    method: 'POST',
                    body: formData
                  });
                  const json = await res.json();
                  
                  if (json.exito) {
                    // Decrementar stock local
                    s -= 1;
                    this.dataset.stock = s;
                    this.textContent = this.dataset.talla + (s > 0 ? ' (' + s + ')' : ' (0)');
                    if (s <= 0) this.disabled = true;

                    // Actualizar contador del carrito
                    const carritoEl = document.getElementById('resumen-carrito');
                    if (carritoEl && json.total_items !== undefined) {
                      carritoEl.textContent = 'Cesta: ' + json.total_items + ' artículo' + (json.total_items !== 1 ? 's' : '');
                    }

                    // si total de tallas llega a 0, ocultar tarjeta
                    const totalNow = Array.from(tallasCont.querySelectorAll('.talla-btn')).reduce((sum, el) => sum + (Number(el.dataset.stock) || 0), 0);
                    if (totalNow <= 0) art.style.display = 'none';
                    
                    console.log('✅ Producto añadido al carrito exitosamente');
                  } else {
                    alert('Error al añadir al carrito: ' + (json.mensaje || 'Error desconocido'));
                  }
                } catch (e) {
                  console.error('Error añadiendo al carrito:', e);
                  alert('Error al añadir al carrito');
                }
              });

              tallasCont.appendChild(tbtn);
              console.log('  ✓ Botón de talla añadido al DOM');
            });

            console.log('🔵 Total de botones creados:', tallasCont.children.length);
            tallasCont.dataset.cargadas = '1';
            console.log('✅ Tallas cargadas y mostradas correctamente');
          } catch (e) {
            console.error('❌ Error cargando tallas para producto', p.id_producto, e);
            tallasCont.innerHTML = '<div style="color: red;">Error: ' + e.message + '</div>';
          }
        });
      });

    } catch (e) {
      cont.innerHTML = '<div>Error cargando productos.</div>';
      console.error(e);
    }
  }
});
