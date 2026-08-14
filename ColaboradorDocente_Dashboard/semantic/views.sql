-- ============================================================================
-- Capa semántica: vistas canónicas sobre las tablas crudas (pma, honorarios,
-- horas_planta). Fuente única de verdad. Aquí se aplican TODAS las reglas §4.
-- Las vistas NO materializan: reflejan datos nuevos al recrear las tablas crudas.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- normalizar_facultad: fuente ÚNICA de verdad para la dimensión FACULTAD (B3.3).
-- trim + colapso de espacios + mayúsculas + sin tildes, y reglas de negocio:
--   · INSTITUTO TECNOLOGICO UCT ≡ FACULTAD TECNICA  -> 'TEC UCT'
--   · VICERRECTORIA ACADEMICA -> desagregada por prefijo de SIGLA:
--        ARQ -> ARQUITECTURA Y EDUCACION, BAC -> BACHILLERATO, resto -> el prefijo
--   · nulos -> '(sin FACULTAD)' (visibles, nunca descartados)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE MACRO norm_txt(s) AS
    strip_accents(upper(trim(regexp_replace(s, '\s+', ' ', 'g'))));

CREATE OR REPLACE MACRO normalizar_facultad(fac, sigla) AS (
    CASE
        WHEN fac IS NULL OR norm_txt(fac) = '' THEN '(sin FACULTAD)'
        WHEN norm_txt(fac) = 'VICERRECTORIA ACADEMICA' THEN
            CASE upper(substr(sigla, 1, 3))
                WHEN 'ARQ' THEN 'ARQUITECTURA Y EDUCACION'
                WHEN 'BAC' THEN 'BACHILLERATO'
                ELSE COALESCE(NULLIF(upper(substr(sigla, 1, 3)), ''), 'VICERRECTORIA ACADEMICA')
            END
        WHEN norm_txt(fac) IN ('INSTITUTO TECNOLOGICO UCT', 'FACULTAD TECNICA') THEN 'TEC UCT'
        ELSE norm_txt(fac)
    END
);

-- ----------------------------------------------------------------------------
-- v_sigla_dim: lookup SIGLA -> FACULTAD modal (para imputar dimensión a PMA).
-- REGLA: facultad más frecuente en honorarios∪planta. 'ambigua'=TRUE si la
-- sigla aparecía en >1 facultad (trazabilidad §2).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_sigla_dim AS
WITH src AS (
    SELECT sigla, normalizar_facultad(facultad, sigla) AS facultad
      FROM honorarios   WHERE sigla IS NOT NULL AND facultad IS NOT NULL
    UNION ALL
    SELECT sigla, normalizar_facultad(facultad, sigla) AS facultad
      FROM horas_planta WHERE sigla IS NOT NULL AND facultad IS NOT NULL
),
conteo AS (
    SELECT sigla, facultad, COUNT(*) AS n FROM src GROUP BY sigla, facultad
),
ranked AS (
    SELECT sigla, facultad, n,
           ROW_NUMBER() OVER (PARTITION BY sigla ORDER BY n DESC, facultad) AS rn,
           COUNT(*)     OVER (PARTITION BY sigla)                            AS n_fac
    FROM conteo
)
SELECT sigla, facultad AS facultad_modal, (n_fac > 1) AS ambigua
FROM ranked WHERE rn = 1;

-- ----------------------------------------------------------------------------
-- v_pma: docencia programada. Clave (periodo,sigla,seccion) ya es única
-- (archivo "corregido"): NO se colapsa (la regla .first() ya está aplicada
-- aguas arriba). FACULTAD se imputa por sigla; CARRERA viene directa en el crudo
-- (a nivel de fila; sin ambigüedad de sigla), solo se rellena el NULL.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_pma AS
SELECT
    p.periodo,
    CAST(p.ano AS INT)                                    AS ano,
    CAST(p.sem AS INT)                                    AS semestre,
    'pma'                                                 AS origen,
    p.sigla,
    CAST(NULL AS BIGINT)                                  AS rut,
    COALESCE(d.facultad_modal, '(sin FACULTAD)')          AS facultad,
    COALESCE(p.carrera, '(sin CARRERA)')                  AS carrera,
    CAST(NULL AS VARCHAR)                                 AS ccosto,
    CAST(NULL AS VARCHAR)                                 AS sub_ccosto,
    CAST(NULL AS VARCHAR)                                 AS nivel_academico,
    CAST(NULL AS VARCHAR)                                 AS unidad,
    CAST(NULL AS VARCHAR)                                 AS departamento,
    CAST(NULL AS VARCHAR)                                 AS categoria,
    CAST(p.horas_total AS DOUBLE)                         AS horas,
    CAST(NULL AS DOUBLE)                                  AS valor,
    CAST(NULL AS DOUBLE)                                  AS inscritos,
    CASE WHEN d.sigla IS NOT NULL THEN 'imputada_sigla' ELSE 'sin_dato' END AS dim_origen,
    COALESCE(d.ambigua, FALSE)                            AS dim_ambigua
FROM pma p
LEFT JOIN v_sigla_dim d USING (sigla);

-- ----------------------------------------------------------------------------
-- v_honorarios: EXPLODE por semestres_detalle (split por coma). Se descartan
-- tokens '' y 'FECHAS_INVERTIDAS' y filas con detalle NULL.
-- REGLA aditividad: VALOR y TOTAL HORAS son totales de la propuesta; al abrir en
-- N semestres se dividen por N (n_validos) para que Σ por periodo = total original
-- (no inflar). Para contar el total completo en cada semestre, quitar "/ n_validos".
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_honorarios AS
WITH exploded AS (
    SELECT
        h.*,
        TRIM(UNNEST(string_split(h.semestres_detalle, ','))) AS periodo_raw,
        len(list_filter(
            list_transform(string_split(h.semestres_detalle, ','), x -> TRIM(x)),
            x -> x <> '' AND x <> 'FECHAS_INVERTIDAS'
        )) AS n_validos
    FROM honorarios h
    WHERE h.semestres_detalle IS NOT NULL
)
SELECT
    periodo_raw                                           AS periodo,
    CAST(split_part(periodo_raw, '-', 1) AS INT)          AS ano,
    CAST(replace(split_part(periodo_raw, '-', 2), 'S', '') AS INT) AS semestre,
    'honorarios'                                          AS origen,
    sigla,
    rut,
    normalizar_facultad(facultad, sigla)                  AS facultad,
    COALESCE(carrera, '(sin CARRERA)')                    AS carrera,
    COALESCE(ccosto, '(sin CCOSTO)')                      AS ccosto,
    COALESCE(sub_ccosto, '(sin SUB CCOSTO)')              AS sub_ccosto,
    COALESCE(nivel_academico, '(sin NIVEL)')              AS nivel_academico,
    CAST(NULL AS VARCHAR)                                 AS unidad,
    CAST(NULL AS VARCHAR)                                 AS departamento,
    CAST(NULL AS VARCHAR)                                 AS categoria,
    CAST(total_horas AS DOUBLE) / NULLIF(n_validos, 0)    AS horas,
    CAST(valor       AS DOUBLE) / NULLIF(n_validos, 0)    AS valor,
    CAST(inscritos   AS DOUBLE)                           AS inscritos,
    'directa'                                             AS dim_origen,
    FALSE                                                 AS dim_ambigua
FROM exploded
WHERE periodo_raw <> '' AND periodo_raw <> 'FECHAS_INVERTIDAS';

-- ----------------------------------------------------------------------------
-- v_planta: docencia de planta. periodo = año-Sn.
-- REGLA: horas por sección/periodo = presenciales + mixtas + ejercicios.
-- 'total_horas_docencia_directa' es total ANUAL por RUT -> NO entra en `horas`
-- (se inflaría). Queda disponible en v_planta_anual para análisis a grano rut/año.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_planta AS
SELECT
    CAST(ano AS VARCHAR) || '-S' || CAST(semestre AS VARCHAR) AS periodo,
    CAST(ano AS INT)                                      AS ano,
    CAST(semestre AS INT)                                 AS semestre,
    'planta'                                              AS origen,
    sigla,
    rut,
    normalizar_facultad(facultad, sigla)                  AS facultad,
    COALESCE(carrera, '(sin CARRERA)')                    AS carrera,
    CAST(NULL AS VARCHAR)                                 AS ccosto,
    CAST(NULL AS VARCHAR)                                 AS sub_ccosto,
    CAST(NULL AS VARCHAR)                                 AS nivel_academico,
    COALESCE(unidad_que_dicta, '(sin UNIDAD)')            AS unidad,
    COALESCE(departamento, '(sin DEPARTAMENTO)')          AS departamento,
    COALESCE(categoria, '(sin CATEGORIA)')                AS categoria,
    CAST(COALESCE(horas_presenciales_o_catedra, 0)
       + COALESCE(horas_mixtas_o_laboratorio, 0)
       + COALESCE(horas_ejercicios, 0) AS DOUBLE)         AS horas,
    CAST(NULL AS DOUBLE)                                  AS valor,
    CAST(estudiantes_inscritos_en_curso_seccion AS DOUBLE) AS inscritos,
    'directa'                                             AS dim_origen,
    FALSE                                                 AS dim_ambigua
FROM horas_planta;

-- Horas docencia directa anual por profesor (grano rut/año, sin inflar por periodo).
CREATE OR REPLACE VIEW v_planta_anual AS
SELECT DISTINCT rut, nombre, ano, facultad, departamento, categoria, planta,
       total_horas_docencia_directa AS horas_anuales
FROM horas_planta;

-- ----------------------------------------------------------------------------
-- v_hechos: tabla de hechos unificada (esquema canónico común a los 3 orígenes).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_hechos AS
SELECT * FROM v_pma
UNION ALL BY NAME
SELECT * FROM v_honorarios
UNION ALL BY NAME
SELECT * FROM v_planta;
