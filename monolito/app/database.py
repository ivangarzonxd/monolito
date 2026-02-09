"""
Módulo inspirado en el ejemplo del profesor, adaptado para la tabla `producto`.
Carga variables desde `.env` y provee funciones CRUD que devuelven diccionarios.
Usa `pymysql` y `DictCursor` para ser compatible con el resto del proyecto.
"""
from dotenv import load_dotenv, find_dotenv
import os
from typing import List, Dict, Any, Optional
import pymysql
from pymysql.cursors import DictCursor

# Carga .env desde la raíz del proyecto
load_dotenv(find_dotenv())


def get_connection():
    """Devuelve una conexión pymysql configurada con variables de entorno."""
    return pymysql.connect(
        host=os.getenv('DB_HOST', '127.0.0.1'),
        user=os.getenv('DB_USER', 'root'),
        password=os.getenv('DB_PASS', ''),
        db=os.getenv('DB_NAME', 'tiendaservidor'),
        charset='utf8mb4',
        cursorclass=DictCursor,
        autocommit=True,
    )


def fetch_all_productos() -> List[Dict[str, Any]]:
    """
    Devuelve todos los productos como lista de diccionarios.
    """
    conn = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        try:
            cur.execute(
                "SELECT id_producto, nombre, categoria, precio, stock, url_imagen, url_imagen_hover FROM producto ORDER BY id_producto"
            )
            rows = cur.fetchall()
            return rows
        finally:
            cur.close()
    finally:
        if conn:
            conn.close()


def fetch_producto_by_id(id_producto: int) -> Optional[Dict[str, Any]]:
    """Obtiene un producto por id o None si no existe."""
    conn = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        try:
            cur.execute(
                "SELECT id_producto, nombre, categoria, precio, stock, url_imagen, url_imagen_hover FROM producto WHERE id_producto = %s",
                (id_producto,)
            )
            row = cur.fetchone()
            return dict(row) if row else None
        finally:
            cur.close()
    finally:
        if conn:
            conn.close()


def insert_producto(datos: Dict[str, Any]) -> int:
    """Inserta un producto y devuelve el id insertado."""
    conn = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        try:
            sql = ("INSERT INTO producto (nombre, categoria, precio, stock, url_imagen, url_imagen_hover) "
                   "VALUES (%s, %s, %s, %s, %s, %s)")
            cur.execute(sql, (
                datos.get('nombre'), datos.get('categoria'), datos.get('precio'), datos.get('stock'),
                datos.get('url_imagen'), datos.get('url_imagen_hover')
            ))
            conn.commit()
            return cur.lastrowid or 0
        finally:
            cur.close()
    finally:
        if conn:
            conn.close()


def update_producto(id_producto: int, datos: Dict[str, Any]) -> bool:
    """Actualiza campos de un producto. Devuelve True si se actualizó alguno."""
    campos_posibles = ['nombre', 'categoria', 'precio', 'stock', 'url_imagen', 'url_imagen_hover']
    partes = []
    parametros = []
    for campo in campos_posibles:
        if campo in datos and datos[campo] is not None:
            partes.append(f"{campo} = %s")
            parametros.append(datos[campo])

    if not partes:
        return False

    parametros.append(id_producto)
    sql = f"UPDATE producto SET {', '.join(partes)} WHERE id_producto = %s"

    conn = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        try:
            cur.execute(sql, tuple(parametros))
            conn.commit()
            return cur.rowcount > 0
        finally:
            cur.close()
    finally:
        if conn:
            conn.close()


def delete_producto(id_producto: int) -> bool:
    """Borra un producto por id. Devuelve True si se borró una fila."""
    conn = None
    try:
        conn = get_connection()
        cur = conn.cursor()
        try:
            cur.execute("DELETE FROM producto WHERE id_producto = %s", (id_producto,))
            conn.commit()
            return cur.rowcount > 0
        finally:
            cur.close()
    finally:
        if conn:
            conn.close()
