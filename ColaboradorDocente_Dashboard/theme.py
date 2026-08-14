"""
theme.py — sistema de temas light/dark por tokens semánticos (Fase 4).

Fuente única de color: TOKENS[modo]. De ahí salen (mismo set, distintos valores):
  - dos templates Plotly (uct_light / uct_dark)
  - la paleta categórica contenida (apilados / series múltiples)
  - el CSS con variables que estiliza Streamlit
  - las constantes legacy (ACENTO / NEUTROS / bandas) que leen los arquetipos

`usar_tema(modo)` activa un tema: fija el template Plotly por defecto y refresca
las constantes de módulo, así los 6 arquetipos (que leen theme.ACENTO/NEUTROS)
se vuelven theme-aware sin modificarse (respeta "no tocar el motor de Fase 2").
"""

from __future__ import annotations

import hashlib
import math

import plotly.graph_objects as go
import plotly.io as pio

# --- Tokens semánticos (§E del addendum) ------------------------------------
TOKENS: dict[str, dict[str, str]] = {
    "light": {
        "bg": "#F7F8F9", "surface": "#FFFFFF", "surface_2": "#F1F3F4",
        "border": "#E4E7EA", "text": "#1B2227", "text_muted": "#667079",
        "grid": "#EDEFF1", "accent": "#0086CA", "accent_soft": "#E3F1FB",
        "positive": "#2E7D46", "negative": "#C0392B",
    },
    "dark": {
        "bg": "#0E1417", "surface": "#171F24", "surface_2": "#1F292F",
        "border": "#2A343B", "text": "#E7ECEF", "text_muted": "#8B97A0",
        "grid": "#222C33", "accent": "#2FA3E0", "accent_soft": "#0F2A3B",
        "positive": "#48B26B", "negative": "#E15B4C",
    },
}
# Acento institucional UCT (Elementor --e-global-color-secondary + isotipo). El
# dorado #FFCC00 queda como realce puntual, no como color de serie (contraste AA).

# Paleta categórica generada en LCh (§5.3): tono recorrido en arco desde el azul
# de marca, alternando luminosidad para separar adyacentes, cromas moderados.
def _lch_a_hex(L: float, C: float, H: float) -> str:
    a, b = C * math.cos(math.radians(H)), C * math.sin(math.radians(H))
    fy = (L + 16) / 116
    fx, fz = fy + a / 500, fy - b / 200

    def finv(t):
        return t ** 3 if t ** 3 > 0.008856 else (t - 16 / 116) / 7.787
    X, Y, Z = 0.95047 * finv(fx), finv(fy), 1.08883 * finv(fz)
    r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z
    g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z
    bl = 0.0557 * X - 0.2040 * Y + 1.0570 * Z

    def gamma(c):
        c = max(0.0, min(1.0, c))
        return 1.055 * c ** (1 / 2.4) - 0.055 if c > 0.0031308 else 12.92 * c
    return "#%02X%02X%02X" % tuple(round(255 * gamma(v)) for v in (r, g, bl))


def _paleta_hcl(n: int, modo: str) -> list[str]:
    L1, L2 = (56, 42) if modo == "light" else (72, 58)
    base = 250  # ~arco del azul institucional
    return [_lch_a_hex(L1 if i % 2 == 0 else L2, 40, (base + i * 360 / n) % 360)
            for i in range(n)]


_PALETA = {m: _paleta_hcl(12, m) for m in TOKENS}
# colorway del template: acento primero (series simples), luego la escala HCL.
CATEGORICAL = {m: [TOKENS[m]["accent"], *_PALETA[m]] for m in TOKENS}
# Bucket "Otros" (cola larga en apilados): gris neutro, fuera de la escala.
OTROS: dict[str, str] = {"light": "#B8C0C7", "dark": "#495560"}

# Neutros legacy que indexan los arquetipos (theme.NEUTROS[0..4]).
_NEUTROS: dict[str, list[str]] = {
    "light": ["#94A3B8", "#CBD5E1", "#64748B", "#E2E8F0", "#475569", "#F1F5F9"],
    "dark":  ["#8B97A0", "#5A6771", "#A7B2BA", "#3A444B", "#C3CCD2", "#2A343B"],
}

FUENTE = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"

# Íconos de línea Material Symbols (§G) — se usan como ':material/nombre:'. Sin emojis.
ICONOS: dict[str, str] = {
    "evolucion": "trending_up", "evolucion_variacion": "show_chart",
    "composicion_apilada": "stacked_bar_chart", "relacion_2metricas": "compare_arrows",
    "atipicos": "warning", "flujo_entidades": "swap_horiz",
    "ajustes": "tune", "tema_light": "light_mode", "tema_dark": "dark_mode",
}


def icono(clave: str) -> str:
    """Token Material para st.markdown/labels: icono('atipicos') -> ':material/warning:'."""
    return f":material/{ICONOS.get(clave, 'circle')}:"


# --- Templates Plotly desde tokens ------------------------------------------
def _template(modo: str) -> go.layout.Template:
    t = TOKENS[modo]
    eje = dict(showline=False, zeroline=False, ticks="outside", ticklen=4,
               tickcolor=t["grid"], exponentformat="none", separatethousands=True,
               tickfont=dict(color=t["text_muted"]), title_font=dict(color=t["text_muted"]))
    return go.layout.Template(layout=dict(
        font=dict(family=FUENTE, size=13, color=t["text"]),
        colorway=CATEGORICAL[modo],
        paper_bgcolor="rgba(0,0,0,0)",   # transparente: muestra la surface de la tarjeta
        plot_bgcolor="rgba(0,0,0,0)",
        separators=",.",                 # es-CL: decimal ',' y miles '.'
        xaxis={**eje, "showgrid": False},
        yaxis={**eje, "showgrid": True, "gridcolor": t["grid"], "gridwidth": 1},
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0,
                    title_text="", font=dict(color=t["text_muted"])),
        title=dict(x=0, xanchor="left", font=dict(size=16, color=t["text"])),
        margin=dict(t=70, r=28, b=48, l=68),
        hoverlabel=dict(font_family=FUENTE, bgcolor=t["surface"],
                        bordercolor=t["border"], font_color=t["text"]),
    ))


def _registrar() -> None:
    for modo in TOKENS:
        pio.templates[f"uct_{modo}"] = _template(modo)


# --- Constantes activas (legacy) que leen los arquetipos --------------------
# Se refrescan en cada usar_tema(); las funciones de figura las leen al construir.
ACENTO = TOKENS["light"]["accent"]
NEUTROS = _NEUTROS["light"]
_BANDA = TOKENS["light"]["surface_2"]
TEMA_ACTUAL = "light"


def usar_tema(modo: str = "light") -> dict[str, str]:
    """Activa un tema: template Plotly por defecto + refresco de constantes.
    Devuelve el dict de tokens para que la UI (CSS/componentes) lo consuma."""
    global ACENTO, NEUTROS, _BANDA, TEMA_ACTUAL
    if modo not in TOKENS:
        modo = "light"
    _registrar()
    pio.templates.default = f"uct_{modo}"
    t = TOKENS[modo]
    ACENTO, NEUTROS, _BANDA, TEMA_ACTUAL = t["accent"], _NEUTROS[modo], t["surface_2"], modo
    return t


def bandas_ano(fig: go.Figure, periodos: list[str]) -> None:
    """Sombreado alternado por año (años pares). Usa el token surface_2 del tema activo.
    Asume eje x categórico en el orden dado (índices 0..n-1)."""
    if not periodos:
        return
    i = 0
    while i < len(periodos):
        ano = periodos[i].split("-")[0]
        j = i
        while j + 1 < len(periodos) and periodos[j + 1].split("-")[0] == ano:
            j += 1
        if int(ano) % 2 == 0:
            fig.add_vrect(x0=i - 0.5, x1=j + 0.5, fillcolor=_BANDA,
                          line_width=0, layer="below", opacity=0.6)
        i = j + 1


# --- Helper de presentación: colapsar cola larga en "Otros" (§F) ------------
def colapsar_otros(df, cat: str, val: str, top_n: int | None = None, etiqueta: str = "Otros"):
    """Deja las top-N categorías por Σ(val) y colapsa el resto en 'etiqueta'.
    top_n=None (default, §3.1) -> muestra TODAS, no colapsa nada. No muta el df."""
    if not top_n:
        return df.copy()
    import pandas as pd  # local: theme no debe exigir pandas para lo demás
    tot = df.groupby(cat, dropna=False)[val].sum().sort_values(ascending=False)
    keep = set(tot.head(top_n).index)
    out = df.copy()
    out[cat] = pd.Series(out[cat]).where(out[cat].isin(keep), etiqueta)
    return out


def color_categorico(categorias: list[str], modo: str | None = None) -> dict[str, str]:
    """Color ESTABLE por categoría: hash determinístico del nombre canónico (no
    orden de aparición) → misma facultad = mismo color en todo panel/periodo.
    'Otros' siempre gris neutro, fuera de la escala (§5.3)."""
    modo = modo or TEMA_ACTUAL
    pal = _PALETA[modo]
    out = {}
    for c in categorias:
        s = str(c)
        if s == "Otros" or s.startswith("Otros ("):
            out[c] = OTROS[modo]
        else:
            idx = int(hashlib.md5(s.encode("utf-8")).hexdigest(), 16) % len(pal)
            out[c] = pal[idx]
    return out


def _deuteranopia(hexc: str) -> tuple[float, float, float]:
    """Simulación deuteranopía (Machado 2009 aprox.) para validar distinguibilidad."""
    r, g, b = (int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return (0.367 * r + 0.861 * g - 0.228 * b,
            0.280 * r + 0.673 * g + 0.047 * b,
            -0.012 * r + 0.043 * g + 0.969 * b)


# --- CSS con variables para Streamlit ---------------------------------------
def css(modo: str = "light") -> str:
    """<style> con las variables del tema aplicadas a la app Streamlit.
    Inyéctalo con st.markdown(theme.css(modo), unsafe_allow_html=True)."""
    t = TOKENS[modo]
    # ponytail: selectores data-testid de Streamlit; pueden cambiar entre versiones.
    return f"""
<style>
:root {{
  --bg:{t['bg']}; --surface:{t['surface']}; --surface-2:{t['surface_2']};
  --border:{t['border']}; --text:{t['text']}; --text-muted:{t['text_muted']};
  --accent:{t['accent']}; --accent-soft:{t['accent_soft']};
  --positive:{t['positive']}; --negative:{t['negative']};
}}
.stApp {{ background:{t['bg']}; color:{t['text']}; font-family:{FUENTE}; }}
[data-testid="stHeader"] {{ background:transparent; }}
[data-testid="stSidebar"] {{ background:{t['surface']}; border-right:1px solid {t['border']}; }}
h1,h2,h3,h4,h5,h6 {{ color:{t['text']}; font-weight:600; }}
/* tarjetas: st.container(border=True) */
[data-testid="stVerticalBlockBorderWrapper"] {{
  background:{t['surface']}; border:1px solid {t['border']}!important;
  border-radius:12px; padding:20px; box-shadow:{'0 1px 2px rgba(16,24,32,.04)' if modo=='light' else 'none'};
}}
[data-testid="stMetricValue"] {{ color:{t['text']}; }}
[data-testid="stMetricLabel"] {{ color:{t['text_muted']}; }}
[data-baseweb="popover"] {{ background:{t['surface']}; }}
.stTabs [data-baseweb="tab-list"] {{ gap:8px; border-bottom:1px solid {t['border']}; }}
.stTabs [aria-selected="true"] {{ color:{t['accent']}; }}
</style>
"""


usar_tema("light")  # al importar: template por defecto activo + constantes pobladas


if __name__ == "__main__":  # self-check mínimo (ponytail)
    import pandas as pd
    _registrar()
    assert {"uct_light", "uct_dark"} <= set(pio.templates), "faltan templates"
    assert usar_tema("dark")["accent"] == TOKENS["dark"]["accent"]
    assert TEMA_ACTUAL == "dark" and NEUTROS is _NEUTROS["dark"]
    d = pd.DataFrame({"c": list("aaabbcd"), "v": [5, 5, 5, 3, 3, 1, 1]})
    r = colapsar_otros(d, "c", "v", top_n=2)
    assert set(r["c"]) == {"a", "b", "Otros"}, r["c"].tolist()
    assert color_categorico(["a", "Otros"], "light")["Otros"] == OTROS["light"]
    # §5.3: acento institucional, estabilidad por hash y distinguibilidad en deuteranopía.
    assert TOKENS["light"]["accent"] == "#0086CA"
    assert color_categorico(["FAC A"], "light")["FAC A"] == \
        color_categorico(["Z", "FAC A"], "light")["FAC A"], "color no estable por nombre"
    dsim = [_deuteranopia(c) for c in _PALETA["light"]]
    dmin = min(sum((x - y) ** 2 for x, y in zip(p, q)) ** 0.5
               for i, p in enumerate(dsim) for q in dsim[i + 1:])
    assert dmin > 0.04, f"paleta poco distinguible en deuteranopía: {dmin:.3f}"
    usar_tema("light")
    print(f"theme OK: acento #0086CA, paleta HCL(12) estable, dmin(deut)={dmin:.3f}")
