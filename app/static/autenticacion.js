// autenticacion.js — adaptado para FastAPI
async function llamadaAuth(accion, datos = {}){
  if (accion === 'login'){
    const res = await fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
    return res.json();
  }
  if (accion === 'logout'){
    const token = localStorage.getItem('token');
    const res = await fetch('/auth/logout', { method: 'POST', headers: { 'Authorization': token ? ('Bearer ' + token) : '' } });
    return res.json();
  }
}

function mostrarBienvenida(usuario){
  const zona = document.querySelector('.zona-derecha');
  const form = document.getElementById('form-login-header');
  form.style.display = 'none';
  let contenedor = document.getElementById('saludo-con-logout');
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.id = 'saludo-con-logout';
  }
  contenedor.innerHTML = '';
  const saludo = document.createElement('span');
  saludo.id = 'saludo-usuario';
  saludo.textContent = 'Bienvenido ' + usuario;
  contenedor.appendChild(saludo);
  const btnLogout = document.getElementById('btn-logout');
  btnLogout.style.display = 'inline-block';
  contenedor.appendChild(btnLogout);
  const resumen = document.getElementById('resumen-carrito');
  zona.insertBefore(contenedor, resumen);
}

function restaurarLogin(){
  const form = document.getElementById('form-login-header');
  form.style.display = 'flex';
  const contenedor = document.getElementById('saludo-con-logout');
  const btnLogout = document.getElementById('btn-logout');
  if (contenedor) {
    contenedor.remove();
    const zona = document.querySelector('.zona-derecha');
    zona.appendChild(btnLogout);
  }
  btnLogout.style.display = 'none';
  document.getElementById('input-usuario').value = '';
  document.getElementById('input-contrasena').value = '';
  localStorage.removeItem('token');
}

document.addEventListener('DOMContentLoaded', function(){
  const form = document.getElementById('form-login-header');
  if (form) {
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      const usuario = document.getElementById('input-usuario').value.trim();
      const contrasena = document.getElementById('input-contrasena').value.trim();
      const resultado = await llamadaAuth('login', { usuario, contrasena });
      if (resultado.exito) {
        localStorage.setItem('token', resultado.token || '');
        mostrarBienvenida(resultado.usuario);
        document.getElementById('mensaje-login').textContent = '';
        // Si es el admin redirigimos automáticamente al panel
        if (resultado.usuario && String(resultado.usuario).toLowerCase() === 'admin') {
          window.location.href = '/admin';
        }
      } else {
        document.getElementById('mensaje-login').textContent = resultado.mensaje || 'Error al iniciar sesión';
      }
    });
  }

  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async function(){
      const r = await llamadaAuth('logout');
      if (r.exito) {
        // Si estamos en /admin, redirigimos a la página principal
        try {
          if (window.location && window.location.pathname && window.location.pathname.startsWith('/admin')){
            localStorage.removeItem('token');
            window.location.href = '/';
            return;
          }
        } catch (e) {
          // ignore
        }
        restaurarLogin();
      }
    });
  }

  (async function(){
    try{
      const token = localStorage.getItem('token');
      const res = await fetch('/auth/estado', { headers: { 'Authorization': token ? ('Bearer ' + token) : '' } });
      const j = await res.json();
      if (j.logueado) mostrarBienvenida(j.usuario);
      else restaurarLogin();
    }catch(e){ console.error(e); }
  })();
});
