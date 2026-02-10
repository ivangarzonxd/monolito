"""
Modelos Pydantic sencillos y en español para validar los datos de `producto`.
"""
from typing import Optional
from pydantic import BaseModel, Field, constr, conint, confloat


class ProductoBase(BaseModel):
    nombre: constr(min_length=1, max_length=100)
    categoria: constr(min_length=1, max_length=100)
    precio: confloat(ge=0)
    # `stock` is optional because the current DB schema may not include this column.
    stock: Optional[conint(ge=0)] = None
    url_imagen: Optional[constr(max_length=255)] = None
    url_imagen_hover: Optional[constr(max_length=255)] = None


class ProductoCrear(ProductoBase):
    """Modelo para crear un producto."""
    pass


class ProductoActualizar(BaseModel):
    """Modelo para actualizar un producto; todos los campos son opcionales."""
    nombre: Optional[constr(min_length=1, max_length=100)] = None
    categoria: Optional[constr(min_length=1, max_length=100)] = None
    precio: Optional[confloat(ge=0)] = None
    stock: Optional[conint(ge=0)] = None
    url_imagen: Optional[constr(max_length=255)] = None
    url_imagen_hover: Optional[constr(max_length=255)] = None


class ProductoMostrar(ProductoBase):
    id_producto: int

    class Config:
        orm_mode = True
