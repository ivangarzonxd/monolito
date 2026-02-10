"""
API principal (FastAPI) con endpoints CRUD para `producto`.
"""
from fastapi import FastAPI, HTTPException, status
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi import Request, Header, Cookie
from uuid import uuid4
from pathlib import Path

from . import schemas
from .database import (
    fetch_all_productos,
    fetch_producto_by_id,
    insert_producto,
    update_producto,
    delete_producto,
)

app = FastAPI(title='Tienda API (sin ORM) - By Ivan Garzon')

# Flag para controlar modo mantenimiento (simplemente en memoria)
_MANTENIMIENTO_ENABLED = False

# Montar estáticos (archivos frontend) desde la carpeta `static` dentro del paquete
static_dir = Path(__file__).resolve().parent / 'static'
templates_dir = Path(__file__).resolve().parent / 'templates'
tienda_root = Path(__file__).resolve().parents[2] / 'tiendaservidor'
# Montar activos estáticos de `tiendaservidor` (imágenes y vídeos) para que el monolito los sirva
if tienda_root.exists():
    imgs = tienda_root / 'imagenes'
    vids = tienda_root / 'videos'
    if imgs.exists():
        app.mount('/imagenes', StaticFiles(directory=str(imgs)), name='imagenes')
    if vids.exists():
        app.mount('/videos', StaticFiles(directory=str(vids)), name='videos')

# Montar archivos estáticos propios del paquete en /static (CSS, JS)
if static_dir.exists():
    app.mount('/static', StaticFiles(directory=str(static_dir), html=True), name='static')

# Servir el index desde la carpeta `templates` para que la app esté en /
@app.get('/', include_in_schema=False)
def root_index():
    index_file = templates_dir / 'index.html'
    if index_file.exists():
        return FileResponse(str(index_file))
    return {'message': 'Index no encontrado'}


@app.get('/admin', include_in_schema=False)
def admin_page():
    admin_file = templates_dir / 'admin.html'
    if admin_file.exists():
        return FileResponse(str(admin_file))
    return {'message': 'Admin no encontrado'}

@app.get('/mantenimiento', include_in_schema=False)
def mantenimiento_page():
    """Página temporal de mantenimiento: devuelve fragmento si el flag está activo.
    Si está desactivado devuelve un JSON indicando que no hay mantenimiento.
    """
    global _MANTENIMIENTO_ENABLED
    if _MANTENIMIENTO_ENABLED:
        maint_file = templates_dir / 'mantenimiento.html'
        if maint_file.exists():
            return FileResponse(str(maint_file), status_code=503)
        return JSONResponse(content={'message': 'Página de mantenimiento no disponible'}, status_code=503)
    return JSONResponse(content={'exito': False, 'mensaje': 'Mantenimiento no activo'})


@app.post('/mantenimiento/enable', include_in_schema=False)
def mantenimiento_enable():
    global _MANTENIMIENTO_ENABLED
    _MANTENIMIENTO_ENABLED = True
    return {'exito': True, 'mensaje': 'Mantenimiento activado'}


@app.post('/mantenimiento/disable', include_in_schema=False)
def mantenimiento_disable():
    global _MANTENIMIENTO_ENABLED
    _MANTENIMIENTO_ENABLED = False
    return {'exito': True, 'mensaje': 'Mantenimiento desactivado'}


@app.get('/mantenimiento/status', include_in_schema=False)
def mantenimiento_status():
    return {'enabled': bool(_MANTENIMIENTO_ENABLED)}
# Autenticación mínima (demo): token en memoria para que el frontend pueda iniciar sesión
_TOKENS: dict[str, str] = {}

def _usuario_desde_token(authorization: str | None):
    if not authorization:
        return None
    if authorization.startswith('Bearer '):
        token = authorization.split(' ', 1)[1]
    else:
        token = authorization
    return _TOKENS.get(token)


def _usuario_desde_token_cookie(token_cookie: str | None = Cookie(default=None)):
    if not token_cookie:
        return None
    return _TOKENS.get(token_cookie)


@app.post('/auth/login')
async def login(request: Request):
    """Login demo: acepta JSON o form-data con `usuario` y `contrasena`.
    Devuelve token si las credenciales coinciden con el demo.
    """
    usuario = None
    contrasena = None
    form_submit = False
    try:
        data = await request.json()
        usuario = data.get('usuario')
        contrasena = data.get('contrasena')
    except Exception:
        form = await request.form()
        usuario = form.get('usuario')
        contrasena = form.get('contrasena')
        form_submit = True

    # Credenciales de ejemplo (para pruebas en clase)
    if usuario == 'admin' and contrasena == 'admin':
        token = str(uuid4())
        _TOKENS[token] = usuario
        # Si vino por formulario, devolver una redirección para que el navegador reciba la cookie
        if form_submit:
            resp = RedirectResponse(url='/admin')
            resp.set_cookie(key='token', value=token, httponly=True, samesite='lax')
            return resp
        # Si vino por fetch/JSON, devolver JSON con token (y también set-cookie por seguridad)
        payload = {'exito': True, 'token': token, 'usuario': usuario}
        resp = JSONResponse(content=payload)
        resp.set_cookie(key='token', value=token, httponly=True, samesite='lax')
        return resp
    return JSONResponse(content={'exito': False, 'mensaje': 'Credenciales inválidas'})


@app.get('/auth/estado')
def estado(authorization: str | None = Header(default=None), token_cookie: str | None = Cookie(default=None)):
    usuario = _usuario_desde_token(authorization) or _usuario_desde_token_cookie(token_cookie)
    if usuario:
        return {'logueado': True, 'usuario': usuario}
    return {'logueado': False}


@app.post('/auth/logout')
def logout(authorization: str | None = Header(default=None), token_cookie: str | None = Cookie(default=None)):
    # intentar eliminar por header o cookie
    token = None
    if authorization:
        token = authorization.split(' ', 1)[1] if authorization.startswith('Bearer ') else authorization
    elif token_cookie:
        token = token_cookie
    if token and token in _TOKENS:
        del _TOKENS[token]
        resp = JSONResponse(content={'exito': True})
        resp.delete_cookie('token')
        return resp
    return JSONResponse(content={'exito': False})


# Nota: autenticación removida por petición del alumno (API abierta)


@app.post('/productos', response_model=schemas.ProductoMostrar, status_code=status.HTTP_201_CREATED)
def crear_producto(payload: schemas.ProductoCrear):
    datos = payload.dict()
    nuevo_id = insert_producto(datos)
    producto = fetch_producto_by_id(nuevo_id)
    if not producto:
        raise HTTPException(status_code=500, detail='No se pudo recuperar el producto creado')
    return producto


@app.get('/productos', response_model=list[schemas.ProductoMostrar])
def listar_productos(categoria: str | None = None):
    productos = fetch_all_productos()
    if categoria:
        cat_norm = categoria.strip().lower()
        productos = [p for p in productos if (p.get('categoria') or '').strip().lower() == cat_norm]
    return productos


@app.get('/categorias')
def listar_categorias():
    productos = fetch_all_productos()
    categorias = sorted({(p.get('categoria') or '').strip() for p in productos if (p.get('categoria') or '').strip()})
    categorias = [c for c in categorias if c]
    return {'exito': True, 'categorias': categorias}


@app.get('/productos/{id_producto}', response_model=schemas.ProductoMostrar)
def obtener_producto(id_producto: int):
    producto = fetch_producto_by_id(id_producto)
    if not producto:
        raise HTTPException(status_code=404, detail='Producto no encontrado')
    return producto


@app.put('/productos/{id_producto}', response_model=schemas.ProductoMostrar)
def actualizar_producto(id_producto: int, payload: schemas.ProductoActualizar):
    cambiados = update_producto(id_producto, payload.dict(exclude_unset=True))
    if not cambiados:
        raise HTTPException(status_code=404, detail='Producto no encontrado o sin cambios')
    producto = fetch_producto_by_id(id_producto)
    if not producto:
        raise HTTPException(status_code=500, detail='Error recuperando producto actualizado')
    return producto


@app.delete('/productos/{id_producto}', status_code=status.HTTP_204_NO_CONTENT)
def eliminar_producto(id_producto: int):
    eliminado = delete_producto(id_producto)
    if not eliminado:
        raise HTTPException(status_code=404, detail='Producto no encontrado')
    return None


# End autenticación (removida)



