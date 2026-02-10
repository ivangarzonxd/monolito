# Tienda API (Monolito sin ORM) — versión para alumnos

Pequeña API REST que gestiona la tabla `producto` usando sentencias SQL directas.

Requisitos mínimos
- Python 3.10+
- MySQL con la base de datos `tiendaservidor` creada (usa `tiendaservidor/database/estructura.sql`).

Instalación y ejecución (Windows)

```powershell
python -m venv .venv
. .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

La documentación automática estará en: http://127.0.0.1:8000/docs

Variables de entorno (opcionales): `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`.

Notas para alumnos
- El código está escrito con nombres en español y comentarios explicativos.
- No usamos ORM: todas las operaciones con la tabla `producto` se realizan con SQL puro.
