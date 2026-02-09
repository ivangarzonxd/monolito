// admin.js — controlador del panel admin embebido
async function apiFetch(path, opts = {}){
  const token = localStorage.getItem('token');
  opts.headers = opts.headers || {};
  if (token) opts.headers['Authorization'] = 'Bearer ' + token;
  if (opts.body && typeof opts.body === 'object'){
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, opts);
  if (res.status === 204) return null;
  return res.json();
}

function crearCampo(nombre, placeholder, tipo='text'){
  const input = document.createElement('input');
  input.name = nombre; input.id = 'f-' + nombre; input.placeholder = placeholder; input.type = tipo;
  return input;
}

document.addEventListener('DOMContentLoaded', function(){
  const acciones = document.getElementById('admin-actions');
  const btnAgregar = document.getElementById('accion-agregar');
  const btnModificar = document.getElementById('accion-modificar');
  const btnBorrar = document.getElementById('accion-borrar');
  const formContainer = document.getElementById('form-container');
  const formTitulo = document.getElementById('form-titulo');
  const formBody = document.getElementById('form-body');
  const formSubmit = document.getElementById('form-submit');
  const formCancel = document.getElementById('form-cancel');
  const formMsg = document.getElementById('form-mensaje');
  const tablaCuerpo = document.getElementById('cuerpo-productos');
  const btnRef = document.getElementById('btn-refrescar');

  async function refrescar(){
    tablaCuerpo.innerHTML = '<tr><td colspan="2">Cargando...</td></tr>';
    try{
      const productos = await apiFetch('/productos');
      if (!Array.isArray(productos)) { tablaCuerpo.innerHTML = '<tr><td colspan="2">Error cargando</td></tr>'; return; }
      tablaCuerpo.innerHTML = '';
      productos.forEach(p => {
        const tr = document.createElement('tr');
        const tdId = document.createElement('td'); tdId.textContent = p.id_producto;
        const tdNom = document.createElement('td'); tdNom.textContent = p.nombre;
        tr.appendChild(tdId); tr.appendChild(tdNom);
        tr.addEventListener('click', ()=>{
          // al hacer click en la fila rellenamos el campo id si existe
          const idInput = document.getElementById('f-id_producto');
          if (idInput) idInput.value = p.id_producto;
        });
        tablaCuerpo.appendChild(tr);
      });
    }catch(e){ tablaCuerpo.innerHTML = '<tr><td colspan="2">Error</td></tr>'; console.error(e); }
  }

  btnRef.addEventListener('click', refrescar);
  refrescar();

  // Comprobar estado de autenticación para mostrar saludo y logout
  (async function checkSession(){
    try{
      const res = await fetch('/auth/estado');
      const j = await res.json();
      if (j.logueado){
        // mostrar saludo en header
        const zona = document.querySelector('.zona-derecha');
        const form = document.getElementById('form-login-header');
        const cont = document.getElementById('saludo-con-logout') || document.createElement('div');
        cont.id = 'saludo-con-logout';
        cont.innerHTML = '';
        const saludo = document.createElement('span'); saludo.id = 'saludo-usuario'; saludo.textContent = 'Bienvenido ' + j.usuario;
        cont.appendChild(saludo);
        if (zona) zona.insertBefore(cont, zona.firstChild);
        const btnLogout = document.getElementById('btn-logout');
        if (btnLogout) btnLogout.style.display = 'inline-block';
      }
    }catch(e){ console.error('Error comprobando sesión', e); }
  })();

  function mostrarForm(tipo){
    // ocultar botones
    acciones.classList.add('hidden');
    formBody.innerHTML = '';
    formMsg.textContent = '';
    if (tipo === 'agregar'){
      formTitulo.textContent = 'Agregar producto';
      // todos los campos de la tabla producto
      const campos = [
        ['nombre','Nombre','text'],['categoria','Categoría','text'],['precio','Precio','number'],['stock','Stock','number'],['url_imagen','URL imagen','text'],['url_imagen_hover','URL imagen hover','text']
      ];
      const cont = document.createElement('div'); cont.className = 'fila-form';
      campos.forEach(c => cont.appendChild(crearCampo(c[0], c[1], c[2])));
      formBody.appendChild(cont);
      formContainer.classList.remove('hidden');
      formSubmit.onclick = async ()=>{
        const data = {};
        campos.forEach(c=>{ const el = document.getElementById('f-'+c[0]); if(el) data[c[0]] = el.value; });
        try{
          const res = await apiFetch('/productos', { method: 'POST', body: { nombre: data.nombre, categoria: data.categoria, precio: Number(data.precio)||0, stock: Number(data.stock)||0, url_imagen: data.url_imagen||'', url_imagen_hover: data.url_imagen_hover||'' } });
          if (res && res.id_producto){ formMsg.style.color='green'; formMsg.textContent = 'Creado id ' + res.id_producto; refrescar(); }
          else { formMsg.style.color='red'; formMsg.textContent = 'Error creando'; }
        }catch(e){ formMsg.style.color='red'; formMsg.textContent = 'Error'; console.error(e); }
      };
    }
    if (tipo === 'modificar'){
      formTitulo.textContent = 'Modificar producto (indica id y nuevos valores)';
      const campos = [['id_producto','ID producto','number'],['nombre','Nombre','text'],['categoria','Categoría','text'],['precio','Precio','number'],['stock','Stock','number'],['url_imagen','URL imagen','text'],['url_imagen_hover','URL imagen hover','text']];
      const cont = document.createElement('div'); cont.className = 'fila-form';
      campos.forEach(c => cont.appendChild(crearCampo(c[0], c[1], c[2])));
      formBody.appendChild(cont);
      formContainer.classList.remove('hidden');
      formSubmit.onclick = async ()=>{
        const id = document.getElementById('f-id_producto').value;
        if (!id){ formMsg.style.color='red'; formMsg.textContent='ID requerido'; return; }
        const body = {};
        ['nombre','categoria','precio','stock','url_imagen','url_imagen_hover'].forEach(k=>{ const v=document.getElementById('f-'+k).value; if(v!==undefined && v!=='') body[k]= (k==='precio'||k==='stock')? Number(v): v; });
        try{
          const res = await apiFetch('/productos/' + encodeURIComponent(id), { method: 'PUT', body: body });
          if (res && res.id_producto){ formMsg.style.color='green'; formMsg.textContent='Actualizado'; refrescar(); }
          else if (res){ formMsg.style.color='green'; formMsg.textContent='Actualizado'; refrescar(); }
          else { formMsg.style.color='red'; formMsg.textContent='No actualizado'; }
        }catch(e){ formMsg.style.color='red'; formMsg.textContent='Error'; console.error(e); }
      };
    }
    if (tipo === 'borrar'){
      formTitulo.textContent = 'Eliminar producto (indica id)';
      const cont = document.createElement('div'); cont.className='fila-form';
      cont.appendChild(crearCampo('id_producto','ID producto','number'));
      formBody.appendChild(cont);
      formContainer.classList.remove('hidden');
      formSubmit.onclick = async ()=>{
        const id = document.getElementById('f-id_producto').value;
        if (!id){ formMsg.style.color='red'; formMsg.textContent='ID requerido'; return; }
        if (!confirm('¿Borrar producto ' + id + '?')) return;
        try{
          const res = await apiFetch('/productos/' + encodeURIComponent(id), { method: 'DELETE' });
          // DELETE devuelve 204 -> apiFetch returns null
          formMsg.style.color='green'; formMsg.textContent='Eliminado'; refrescar();
        }catch(e){ formMsg.style.color='red'; formMsg.textContent='Error'; console.error(e); }
      };
    }
  }

  btnAgregar.addEventListener('click', ()=>mostrarForm('agregar'));
  btnModificar.addEventListener('click', ()=>mostrarForm('modificar'));
  btnBorrar.addEventListener('click', ()=>mostrarForm('borrar'));

  formCancel.addEventListener('click', ()=>{ formContainer.classList.add('hidden'); acciones.classList.remove('hidden'); formBody.innerHTML=''; formMsg.textContent=''; });

  // logout button (if present)
  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout){ btnLogout.addEventListener('click', async ()=>{ const token = localStorage.getItem('token'); if (!token) return; const r = await fetch('/auth/logout', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token } }); const j = await r.json(); if (j.exito){ localStorage.removeItem('token'); window.location.href = '/'; } }); }
});
