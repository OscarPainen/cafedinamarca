"""
ingesta/contratos.py — contrato de datos por fuente (declarativo, Fase 1).

TODA expectativa de esquema vive aquí: si mañana llega una fuente nueva, se
agrega un FuenteContrato y nada más cambia. Si un archivo de 2027 renombra una
columna, se suma el alias y el motor la mapea sola (tolerancia a drift).

Este módulo es puro (nombres y reglas, sin IO): el motor (Fase 2) lo consume.

Nota sobre clave natural: la clave declarada identifica una fila de negocio, pero
NO garantiza unicidad física — honorarios trae filas 100% duplicadas de origen
(604 de 9.003, ver validación 'duplicados_exactos'). El motor añade siempre un
ordinal técnico `_dup_idx` dentro del grupo de clave repetida, así el upsert es
determinista sin perder filas ni fingir una unicidad que el origen no tiene.
"""

from __future__ import annotations

import datetime as _dt
from dataclasses import dataclass, field

# Rango plausible de años (validación 'periodo_en_rango').
ANO_MIN = 2018
ANO_MAX = _dt.date.today().year + 1

# Tipos declarables: 'texto' | 'entero' | 'numero' | 'fecha'.
# La coerción real la aplica lector.limpia() (reutiliza pipeline.py).


@dataclass(frozen=True)
class FuenteContrato:
    id: str                                    # "pma" | "honorarios" | "planta"
    label: str
    tabla: str                                 # tabla canónica destino en DuckDB
    columnas_requeridas: dict[str, str]        # {canonico: tipo}
    columnas_opcionales: dict[str, str]
    alias_columnas: dict[str, list[str]]       # {canonico: [variantes toleradas]} -> drift
    clave_natural: list[str]                   # upsert idempotente (+ _dup_idx técnico)
    firma_deteccion: set[str]                  # columnas que identifican la fuente al subir
    regla_periodo: str                         # ver derivar_periodos()
    metrica_control: str                       # columna para la cuadratura Σ antes/después
    validaciones: list[str] = field(default_factory=list)
    grano_vigencia: str = "periodo"            # "periodo" | "ano" (F0 §3: honorarios por año)

    @property
    def columnas(self) -> dict[str, str]:
        return {**self.columnas_requeridas, **self.columnas_opcionales}


# Validaciones comunes a toda fuente (implementadas en Fase 2).
_BASE = ["columnas_requeridas", "tipos_coercibles", "periodo_derivable",
         "periodo_en_rango", "clave_sin_nulos", "cuadratura"]


CONTRATOS: dict[str, FuenteContrato] = {
    # ------------------------------------------------------------------ PMA --
    # Docencia programada. Sin RUT ni FACULTAD (la facultad se imputa por SIGLA
    # en v_sigla_dim). Clave (ano,sem,sigla,seccion): 11.730/11.730 únicas.
    "pma": FuenteContrato(
        id="pma", label="PMA · docencia programada", tabla="pma",
        columnas_requeridas={
            "ano": "entero", "sem": "entero", "sigla": "texto",
            "seccion": "entero", "horas_total": "numero",
        },
        columnas_opcionales={
            "periodo": "texto", "carrera": "texto", "nombre_curso": "texto",
        },
        alias_columnas={
            "ano": ["anio", "year", "ano_academico"],
            "sem": ["semestre", "sem_academico", "nro_semestre"],
            "sigla": ["sigla_curso", "cod_curso", "codigo_curso"],
            "seccion": ["secc", "nro_seccion", "n_seccion"],
            "horas_total": ["horas", "horas_totales", "total_horas", "hrs_total"],
            "nombre_curso": ["curso", "asignatura", "nombre_asignatura"],
            "carrera": ["nombre_carrera"],
        },
        clave_natural=["ano", "sem", "sigla", "seccion"],
        firma_deteccion={"horas_total", "sigla", "seccion", "sem"},
        regla_periodo="columnas:ano,sem",
        metrica_control="horas_total",
        validaciones=_BASE + ["clave_unica", "metrica_no_negativa"],
    ),

    # ----------------------------------------------------------- HONORARIOS --
    # Propuestas de pago. El periodo NO es una columna: vive dentro de
    # semestres_detalle ('2025-S2,2026-S1'), por eso vigencia por AÑO (F0 §3b).
    # Clave sin unicidad física: 424 grupos repetidos, 416 idénticos en todas
    # las columnas -> ordinal _dup_idx + flag 'duplicados_exactos'.
    "honorarios": FuenteContrato(
        id="honorarios", label="Honorarios · propuestas de pago", tabla="honorarios",
        columnas_requeridas={
            "nro_propuesta": "numero", "ano": "entero", "rut": "entero",
            "sigla": "texto", "seccion": "numero", "valor": "numero",
            "total_horas": "numero", "semestres_detalle": "texto",
        },
        columnas_opcionales={
            "facultad": "texto", "carrera": "texto", "cod_carrera": "numero",
            "ccosto": "texto", "sub_ccosto": "texto", "nombre_academico": "texto",
            "nivel_academico": "texto", "nombre_curso": "texto", "inscritos": "numero",
            "hrs_cat": "numero", "hrs_lab": "numero", "hrs_eje": "numero",
            "hrs_admc": "numero", "hrs_pres": "numero", "hrs_mixtas": "numero",
            "hrs_admp": "numero", "inicio": "fecha", "termino": "fecha",
            "factor": "numero", "n_semestres": "numero",
        },
        alias_columnas={
            "nro_propuesta": ["n_propuesta", "numero_propuesta", "propuesta",
                              "nro_propuesta_honorarios", "id_propuesta"],
            "ano": ["anio", "ano_propuesta"],
            "rut": ["rut_academico", "rut_docente"],
            "sigla": ["sigla_curso", "cod_curso"],
            "seccion": ["secc", "nro_seccion"],
            "valor": ["monto", "monto_pagado", "valor_total", "monto_total"],
            "total_horas": ["horas_total", "horas_totales", "total_hrs"],
            "semestres_detalle": ["semestres", "detalle_semestres", "semestre_detalle"],
            "nombre_academico": ["academico", "nombre_docente", "docente"],
            "nivel_academico": ["nivel"],
            "inscritos": ["estudiantes_inscritos", "n_inscritos", "alumnos"],
            "inicio": ["fecha_inicio", "f_inicio"],
            "termino": ["fecha_termino", "f_termino", "fin"],
            "ccosto": ["centro_costo", "c_costo"],
            "sub_ccosto": ["sub_centro_costo", "subccosto"],
        },
        clave_natural=["nro_propuesta", "rut", "sigla", "seccion",
                       "inicio", "termino", "ccosto"],
        firma_deteccion={"nro_propuesta", "semestres_detalle", "valor"},
        regla_periodo="lista:semestres_detalle",
        metrica_control="valor",
        validaciones=_BASE + ["duplicados_exactos", "factor_esperado",
                              "mer1000_valor", "fechas_invertidas"],
        grano_vigencia="ano",
    ),

    # ---------------------------------------------------------------- PLANTA --
    # Docencia de planta. unidad_que_dicta ENTRA en la clave: 16 secciones se
    # atribuyen a dos unidades (depto + magíster) y son filas distintas; sin ella
    # se perderían al hacer upsert. Con ella: 9.205/9.205 únicas.
    "planta": FuenteContrato(
        id="planta", label="Planta · docencia directa", tabla="horas_planta",
        columnas_requeridas={
            "ano": "entero", "semestre": "entero", "rut": "entero",
            "sigla": "texto", "seccion": "entero", "unidad_que_dicta": "texto",
            "horas_presenciales_o_catedra": "numero",
        },
        columnas_opcionales={
            "dv": "texto", "nombre": "texto", "facultad": "texto",
            "departamento": "texto", "carrera": "texto", "planta": "texto",
            "categoria": "texto", "opcion": "texto",
            "mas_del_50_cursos_en_primer_ano": "texto",
            "mas_del_50_cursos_sobre_50_estudiantes": "texto",
            "total_horas_docencia_directa": "numero", "grupos": "entero",
            "horas_mixtas_o_laboratorio": "numero", "horas_ejercicios": "numero",
            "estudiantes_inscritos_en_curso_seccion": "entero",
            "tipo_curso": "texto", "curso_tutorial": "texto",
        },
        alias_columnas={
            "ano": ["anio"],
            "semestre": ["sem", "nro_semestre"],
            "rut": ["rut_academico", "rut_docente"],
            "sigla": ["sigla_curso", "cod_curso"],
            "seccion": ["secc", "nro_seccion"],
            "unidad_que_dicta": ["unidad", "unidad_dicta", "unidad_academica"],
            "horas_presenciales_o_catedra": ["horas_presenciales", "hrs_presenciales",
                                             "horas_catedra", "hrs_cat"],
            "horas_mixtas_o_laboratorio": ["horas_mixtas", "hrs_mixtas",
                                           "horas_laboratorio", "hrs_lab"],
            "horas_ejercicios": ["hrs_ejercicios", "hrs_eje"],
            "estudiantes_inscritos_en_curso_seccion": ["inscritos", "estudiantes_inscritos",
                                                       "alumnos_seccion"],
            "total_horas_docencia_directa": ["total_horas_docencia", "horas_anuales"],
            "nombre": ["nombre_academico", "nombre_docente"],
        },
        clave_natural=["ano", "semestre", "rut", "sigla", "seccion", "unidad_que_dicta"],
        firma_deteccion={"total_horas_docencia_directa", "unidad_que_dicta",
                         "horas_presenciales_o_catedra"},
        regla_periodo="columnas:ano,semestre",
        metrica_control="horas_presenciales_o_catedra",
        validaciones=_BASE + ["clave_unica", "seccion_multi_unidad", "metrica_no_negativa"],
    ),
}


# --- Alias: mapeo de columnas del archivo -> canónicas -----------------------
def mapa_alias(contrato: FuenteContrato) -> dict[str, str]:
    """{nombre_en_archivo: canonico}. El canónico siempre mapea a sí mismo."""
    m = {c: c for c in contrato.columnas}
    for canonico, variantes in contrato.alias_columnas.items():
        for v in variantes:
            m.setdefault(v, canonico)      # el nombre canónico gana ante colisión
    return m


def aplicar_alias(cols: list[str], contrato: FuenteContrato) -> tuple[dict[str, str], list[str]]:
    """Renombres a aplicar y columnas del archivo que el contrato no reconoce."""
    m = mapa_alias(contrato)
    renombres = {c: m[c] for c in cols if c in m and m[c] != c}
    ya_presentes = {c for c in cols if c in contrato.columnas}
    renombres = {k: v for k, v in renombres.items() if v not in ya_presentes}
    desconocidas = [c for c in cols if c not in m]
    return renombres, desconocidas


# --- Detección de fuente por firma -------------------------------------------
def detectar_fuente(cols: list[str]) -> tuple[str | None, dict[str, float]]:
    """Puntaje por fuente = |firma ∩ columnas (tras alias)| / |firma|.
    Devuelve (fuente, puntajes); fuente=None si nada llega a 1.0 o si empatan."""
    puntajes: dict[str, float] = {}
    for fid, c in CONTRATOS.items():
        m = mapa_alias(c)
        canonicas = {m.get(x, x) for x in cols}
        puntajes[fid] = len(c.firma_deteccion & canonicas) / len(c.firma_deteccion)
    ganadores = [f for f, p in puntajes.items() if p == 1.0]
    return (ganadores[0] if len(ganadores) == 1 else None), puntajes


# --- Periodo -----------------------------------------------------------------
def _fmt(ano, sem) -> str:
    return f"{int(ano)}-S{int(sem)}"


def derivar_periodos(contrato: FuenteContrato, df) -> list[str]:
    """Periodos que trae el archivo, ordenados. Dos reglas:
      'columnas:a,b'          -> par (año, semestre) por fila
      'lista:col'             -> lista separada por comas dentro de la celda
                                 (descarta '' y 'FECHAS_INVERTIDAS', igual que v_honorarios)
    """
    modo, arg = contrato.regla_periodo.split(":", 1)
    if modo == "columnas":
        ca, cs = arg.split(",")
        pares = df[[ca, cs]].dropna().drop_duplicates()
        out = {_fmt(a, s) for a, s in pares.itertuples(index=False)}
    elif modo == "lista":
        out = set()
        for celda in df[arg].dropna().unique():
            out |= {t for t in (x.strip() for x in str(celda).split(","))
                    if t and t != "FECHAS_INVERTIDAS"}
    else:
        raise ValueError(f"regla_periodo desconocida: {contrato.regla_periodo!r}")
    return sorted(out, key=lambda p: (p.split("-")[0], p.split("-")[-1]))


def claves_vigencia(contrato: FuenteContrato, periodos: list[str]) -> list[str]:
    """Unidades sobre las que se resuelve vigencia (F0 §3): periodo, o año en
    honorarios —una propuesta puede abarcar dos semestres, así que el semestre
    no es una unidad de reemplazo segura."""
    if contrato.grano_vigencia == "ano":
        return sorted({p.split("-")[0] for p in periodos})
    return list(periodos)


if __name__ == "__main__":  # self-check (ponytail)
    import pandas as pd

    # 1. detección por firma: cada contrato se reconoce a sí mismo, sin empates.
    for fid, c in CONTRATOS.items():
        det, p = detectar_fuente(list(c.columnas))
        assert det == fid, (fid, det, p)

    # 2. drift: un archivo 2027 con nombres distintos mapea igual.
    #    (las cabeceras llegan ya normalizadas por pipeline.normaliza: sin tildes)
    drift = ["anio", "semestre", "sigla_curso", "nro_seccion", "hrs_total", "curso"]
    det, _ = detectar_fuente(drift)
    assert det == "pma", det
    ren, desc = aplicar_alias(drift, CONTRATOS["pma"])
    assert ren["hrs_total"] == "horas_total" and ren["anio"] == "ano" and not desc, (ren, desc)

    # 3. ambigüedad -> None (no adivina).
    assert detectar_fuente(["sigla", "rut"])[0] is None

    # 4. periodo por columnas y por lista.
    dfp = pd.DataFrame({"ano": [2026, 2026, 2025], "sem": [2, 1, 2]})
    assert derivar_periodos(CONTRATOS["pma"], dfp) == ["2025-S2", "2026-S1", "2026-S2"]
    dfh = pd.DataFrame({"semestres_detalle": ["2025-S2,2026-S1", "FECHAS_INVERTIDAS", None, ""]})
    assert derivar_periodos(CONTRATOS["honorarios"], dfh) == ["2025-S2", "2026-S1"]

    # 5. grano de vigencia: honorarios colapsa a año.
    assert claves_vigencia(CONTRATOS["honorarios"], ["2025-S2", "2026-S1"]) == ["2025", "2026"]
    assert claves_vigencia(CONTRATOS["pma"], ["2026-S1"]) == ["2026-S1"]

    print("contratos OK:", ", ".join(CONTRATOS))
