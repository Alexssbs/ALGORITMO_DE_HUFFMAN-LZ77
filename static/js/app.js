/**
 * CompressorEdu — Lógica principal del frontend
 * Maneja interacciones UI, llamadas API, y visualizaciones
 */

// ── Estado global ────────────────────────────────────────────
const estado = {
  texto: "",
  algoritmo: "huffman",
  resultadoCompresion: null,
  textoRecuperado: null,
  chart: null,
};

// ── Utils ────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(2)} KB`;
}

function showLoader(msg = "Procesando...") {
  $("#loader").classList.remove("hidden");
  $("#loader-msg").textContent = msg;
}

function hideLoader() {
  $("#loader").classList.add("hidden");
}

function showToast(msg, tipo = "info") {
  const toast = $("#toast");
  toast.textContent = msg;
  toast.className = `toast ${tipo}`;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3500);
}

async function fetchAPI(url, opciones) {
  const resp = await fetch(url, opciones);
  const data = await resp.json();
  if (!resp.ok || data.error) throw new Error(data.error || "Error del servidor");
  return data;
}

// ── Navegación ────────────────────────────────────────────────
$$(".nav-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    $$(".nav-tab").forEach((t) => t.classList.remove("active"));
    $$(".section").forEach((s) => {
      s.classList.remove("active");
      s.classList.add("hidden");
    });
    tab.classList.add("active");
    const sec = $(`#section-${tab.dataset.section}`);
    sec.classList.add("active");
    sec.classList.remove("hidden");
  });
});

// ── Toggle texto / archivo ────────────────────────────────────
$("#btn-texto").addEventListener("click", () => {
  $("#modo-texto").classList.remove("hidden");
  $("#modo-archivo").classList.add("hidden");
  $("#btn-texto").classList.add("active");
  $("#btn-archivo").classList.remove("active");
});

$("#btn-archivo").addEventListener("click", () => {
  $("#modo-texto").classList.add("hidden");
  $("#modo-archivo").classList.remove("hidden");
  $("#btn-archivo").classList.add("active");
  $("#btn-texto").classList.remove("active");
});

// ── Stats del textarea ────────────────────────────────────────
$("#texto-input").addEventListener("input", () => {
  const txt = $("#texto-input").value;
  const bytes = new TextEncoder().encode(txt).length;
  $("#text-stats").textContent = `${txt.length.toLocaleString()} caracteres · ${formatBytes(bytes)}`;
});

// ── Selector de algoritmo ─────────────────────────────────────
$$("input[name='algoritmo']").forEach((radio) => {
  radio.addEventListener("change", () => {
    estado.algoritmo = radio.value;
    const configPanel = $("#config-lz77");
    if (radio.value === "lz77") {
      configPanel.classList.remove("hidden");
    } else {
      configPanel.classList.add("hidden");
    }
  });
});

// Actualizar valores mostrados de los sliders/configuración LZ77
if (document.getElementById("tam-ventana")) {
  $("#tam-ventana").addEventListener("input", (e) => {
    $("#ventana-val").textContent = e.target.value;
  });
}
if (document.getElementById("tam-buffer")) {
  $("#tam-buffer").addEventListener("input", (e) => {
    $("#buffer-val").textContent = e.target.value;
  });
}

// ── Drag & Drop ───────────────────────────────────────────────
const dropzone = $("#dropzone");

["dragenter", "dragover"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add("drag-over");
  })
);

["dragleave", "drop"].forEach((ev) =>
  dropzone.addEventListener(ev, () => dropzone.classList.remove("drag-over"))
);

dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (file) cargarArchivo(file);
});

$("#file-input").addEventListener("change", (e) => {
  if (e.target.files[0]) cargarArchivo(e.target.files[0]);
});

function cargarArchivo(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    estado.texto = e.target.result;
    const info = $("#archivo-info");
    info.classList.remove("hidden");
    info.innerHTML = `
      <span class="file-icon">📄</span>
      <div>
        <strong>${file.name}</strong>
        <div style="color:var(--text-muted);font-size:0.75rem">${formatBytes(file.size)} · ${file.type || "texto"}</div>
      </div>`;
    showToast(`Archivo "${file.name}" cargado`, "success");
  };
  reader.onerror = () => showToast("Error leyendo el archivo", "error");
  reader.readAsText(file, "utf-8");
}

// ── Obtener texto activo ──────────────────────────────────────
function obtenerTexto() {
  if (!$("#btn-texto").classList.contains("active")) {
    return estado.texto;
  }
  return $("#texto-input").value;
}

// ── COMPRIMIR ─────────────────────────────────────────────────
$("#btn-comprimir").addEventListener("click", async () => {
  const texto = obtenerTexto();
  if (!texto.trim()) {
    showToast("Ingresa texto o carga un archivo primero", "error");
    return;
  }

  const algoritmo = document.querySelector("input[name='algoritmo']:checked").value;
  estado.algoritmo = algoritmo;
  estado.texto = texto;

  showLoader(`Comprimiendo con ${algoritmo.toUpperCase()}...`);

  try {
    const payload = { texto, algoritmo };
    if (algoritmo === "lz77") {
      payload.tam_ventana = parseInt($("#tam-ventana").value);
      payload.tam_buffer = parseInt($("#tam-buffer").value);
    }

    const data = await fetchAPI("/api/comprimir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    estado.resultadoCompresion = data;
    estado.textoRecuperado = null;

    renderizarResultados(data);
    $("#btn-descomprimir").disabled = false;
    $("#btn-dl-descomprimido").disabled = true;
    showToast("¡Compresión exitosa!", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    hideLoader();
  }
});

// ── DESCOMPRIMIR ──────────────────────────────────────────────
$("#btn-descomprimir").addEventListener("click", async () => {
  if (!estado.resultadoCompresion) return;

  showLoader("Descomprimiendo...");

  try {
    const payload = {
      algoritmo: estado.algoritmo,
      texto_original: estado.texto,
      datos_comprimidos: estado.resultadoCompresion.datos_comprimidos,
    };

    if (estado.algoritmo === "huffman") {
      payload.metadatos = estado.resultadoCompresion.metadatos;
    }

    const data = await fetchAPI("/api/descomprimir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    estado.textoRecuperado = data.texto_recuperado;

    // Mostrar validación
    const banner = $("#validacion-banner");
    banner.classList.remove("hidden", "success", "error");

    if (data.validacion_exitosa === true) {
      banner.classList.add("success");
      banner.innerHTML = "✅ Validación exitosa — El texto recuperado es idéntico al original";
    } else if (data.validacion_exitosa === false) {
      banner.classList.add("error");
      banner.innerHTML = "❌ Error de validación — El texto recuperado difiere del original";
    } else {
      banner.classList.add("success");
      banner.innerHTML = `✅ Descompresión exitosa — ${data.longitud.toLocaleString()} caracteres recuperados`;
    }

    $("#btn-dl-descomprimido").disabled = false;
    showToast("Descompresión completada", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    hideLoader();
  }
});

// ── LIMPIAR ───────────────────────────────────────────────────
$("#btn-limpiar").addEventListener("click", () => {
  $("#texto-input").value = "";
  $("#text-stats").textContent = "0 caracteres · 0 bytes";
  $("#archivo-info").classList.add("hidden");
  $("#resultados").classList.add("hidden");
  $("#validacion-banner").classList.add("hidden");
  $("#btn-descomprimir").disabled = true;
  $("#btn-dl-descomprimido").disabled = true;
  estado.resultadoCompresion = null;
  estado.textoRecuperado = null;
  estado.texto = "";
  showToast("Limpiado", "info");
});

// ── RENDERIZAR RESULTADOS ─────────────────────────────────────
function renderizarResultados(data) {
  const { estadisticas } = data;
  const resultados = $("#resultados");
  resultados.classList.remove("hidden");

  // Stats cards
  const statsGrid = $("#stats-grid");
  if (data.algoritmo === "huffman") {
    statsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-value">${formatBytes(estadisticas.tam_original)}</div>
        <div class="stat-label">Tamaño original</div>
      </div>
      <div class="stat-card green">
        <div class="stat-value">${formatBytes(estadisticas.tam_comprimido)}</div>
        <div class="stat-label">Tamaño comprimido</div>
      </div>
      <div class="stat-card ${estadisticas.porcentaje > 0 ? 'blue' : 'red'}">
        <div class="stat-value">${estadisticas.porcentaje}%</div>
        <div class="stat-label">Reducción</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${estadisticas.tiempo_ms}ms</div>
        <div class="stat-label">Tiempo</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${estadisticas.chars_unicos}</div>
        <div class="stat-label">Chars únicos</div>
      </div>`;
  } else {
    statsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-value">${formatBytes(estadisticas.tam_original)}</div>
        <div class="stat-label">Tamaño original</div>
      </div>
      <div class="stat-card green">
        <div class="stat-value">${formatBytes(estadisticas.tam_comprimido)}</div>
        <div class="stat-label">Tamaño comprimido</div>
      </div>
      <div class="stat-card ${estadisticas.porcentaje > 0 ? 'blue' : 'red'}">
        <div class="stat-value">${estadisticas.porcentaje}%</div>
        <div class="stat-label">Reducción</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${estadisticas.tiempo_ms}ms</div>
        <div class="stat-label">Tiempo</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${estadisticas.total_triples}</div>
        <div class="stat-label">Total triples</div>
      </div>`;
  }

  // Visualizaciones
  if (data.algoritmo === "huffman") {
    renderizarHuffman(data);
  } else {
    renderizarLZ77(data);
  }
}

// ── VISUALIZACIONES HUFFMAN ───────────────────────────────────
function renderizarHuffman(data) {
  const tabs = [
    { id: "frecuencias", label: "📊 Frecuencias" },
    { id: "codigos", label: "🔡 Tabla de códigos" },
    { id: "arbol", label: "🌳 Árbol" },
    { id: "bits", label: "⬛ Bits" },
  ];
  renderizarTabs(tabs, (tabId) => {
    switch (tabId) {
      case "frecuencias": return renderFrequencias(data.frecuencias);
      case "codigos": return renderCodigos(data.codigos);
      case "arbol": return renderArbol(data.arbol, data.codigos);
      case "bits": return renderBits(data.bits_ejemplo);
    }
  });
}

function renderFrequencias(frecuencias) {
  const ordenado = Object.entries(frecuencias).sort((a, b) => b[1] - a[1]);
  const maxFreq = Math.max(...ordenado.map((e) => e[1]));
  return `
    <div style="margin-bottom:12px;color:var(--text-muted);font-size:0.82rem">
      ${ordenado.length} caracteres únicos encontrados
    </div>
    <div class="freq-grid">
      ${ordenado.map(([char, freq]) => `
        <div class="freq-item" title="${escapeHtml(JSON.stringify(char))}: ${freq} veces">
          <div class="freq-char">${escapeHtml(char === " " ? "·" : char === "\n" ? "↵" : char)}</div>
          <div style="background:var(--bg);height:4px;border-radius:2px;margin:5px 0">
            <div style="background:var(--accent);height:100%;width:${Math.round((freq/maxFreq)*100)}%;border-radius:2px"></div>
          </div>
          <div class="freq-count">${freq}×</div>
        </div>`).join("")}
    </div>`;
}

function renderCodigos(codigos) {
  const ordenado = Object.entries(codigos).sort((a, b) => a[1].length - b[1].length);
  return `
    <div class="codes-table-wrapper">
      <table class="codes-table">
        <thead><tr><th>Char</th><th>Código binario</th><th>Long.</th><th>Representación</th></tr></thead>
        <tbody>
          ${ordenado.map(([char, codigo]) => `
            <tr>
              <td class="code-char">${escapeHtml(char === " " ? "ESPACIO" : char === "\n" ? "NUEVA_LÍNEA" : char === "\t" ? "TAB" : char)}</td>
              <td class="code-binary">${codigo}</td>
              <td style="color:var(--text-muted)">${codigo.length}</td>
              <td style="font-size:0.75rem;color:var(--text-muted)">
                ${char.charCodeAt(0)} (U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4,"0")})
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

function renderArbol(arbol, codigos) {
  if (!arbol) return "<p style='color:var(--text-muted)'>No se pudo generar el árbol</p>";

  const W = 900;
  const NODE_R = 22;
  const LEVEL_H = 80;
  const nodes = [];
  const edges = [];

  function calcPos(nodo, x, y, ancho) {
    if (!nodo) return;
    const id = nodes.length;
    nodes.push({ id, x, y, nodo });

    if (nodo.izquierda) {
      const childId = nodes.length;
      calcPos(nodo.izquierda, x - ancho / 2, y + LEVEL_H, ancho / 2);
      edges.push({ from: id, to: childId, label: "0" });
    }
    if (nodo.derecha) {
      const childId = nodes.length;
      calcPos(nodo.derecha, x + ancho / 2, y + LEVEL_H, ancho / 2);
      edges.push({ from: id, to: childId, label: "1" });
    }
  }

  calcPos(arbol, W / 2, 40, W / 3);

  const maxY = Math.max(...nodes.map((n) => n.y));
  const H = maxY + 60;

  const edgeSVG = edges.map((e) => {
    const f = nodes[e.from];
    const t = nodes[e.to];
    const mx = (f.x + t.x) / 2;
    const my = (f.y + t.y) / 2;
    return `
      <line class="tree-edge" x1="${f.x}" y1="${f.y}" x2="${t.x}" y2="${t.y}"/>
      <text class="edge-label" x="${mx}" y="${my}" text-anchor="middle">${e.label}</text>`;
  }).join("");

  const nodeSVG = nodes.map((n) => {
    const isLeaf = n.nodo.caracter !== null;
    const char = n.nodo.caracter;
    const displayChar = char === " " ? "·" : char === "\n" ? "↵" : char;
    return `
      <g class="tree-node ${isLeaf ? "leaf" : "internal"}">
        <circle cx="${n.x}" cy="${n.y}" r="${NODE_R}"/>
        ${isLeaf ? `<text class="char-label" x="${n.x}" y="${n.y - 5}" text-anchor="middle" dominant-baseline="middle">${escapeHtml(displayChar)}</text>` : ""}
        <text x="${n.x}" y="${n.y + (isLeaf ? 8 : 0)}" text-anchor="middle" dominant-baseline="middle" style="font-size:${isLeaf?9:11}px">
          ${n.nodo.frecuencia}
        </text>
      </g>`;
  }).join("");

  return `
    <div id="tree-container">
      <svg id="tree-svg" viewBox="0 0 ${W} ${H}" width="100%" height="${Math.min(H, 500)}">
        ${edgeSVG}
        ${nodeSVG}
      </svg>
    </div>
    <p style="font-size:0.75rem;color:var(--text-muted);margin-top:8px;text-align:center">
      Nodos hoja = caracteres · Nodos internos = suma de frecuencias · 0=izquierda, 1=derecha
    </p>`;
}

function renderBits(bitsEjemplo) {
  // Colorear grupos de 8 bits
  const grupos = [];
  for (let i = 0; i < bitsEjemplo.length; i += 8) {
    grupos.push(bitsEjemplo.slice(i, i + 8));
  }
  return `
    <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:12px">
      Representación binaria comprimida (primeros 200 bits / grupos de 8):
    </p>
    <div class="bits-display">
      ${grupos.map((g, i) => `<span style="color:${i%2===0?'var(--accent)':'#f0c040'}">${g}</span>`).join(" ")}
      ${bitsEjemplo.endsWith("...") ? '<span style="color:var(--text-muted)"> ...</span>' : ""}
    </div>`;
}

// ── VISUALIZACIONES LZ77 ──────────────────────────────────────
function renderizarLZ77(data) {
  const tabs = [
    { id: "triples", label: "📦 Triples" },
    { id: "pasos", label: "🔍 Proceso" },
    { id: "stats", label: "📈 Estadísticas" },
  ];
  renderizarTabs(tabs, (tabId) => {
    switch (tabId) {
      case "triples": return renderTriples(data.triples_muestra, data.estadisticas);
      case "pasos": return renderPasos(data.pasos_visualizacion);
      case "stats": return renderStatsLZ77(data.estadisticas);
    }
  });
}

function renderTriples(triples, stats) {
  return `
    <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:12px">
      Mostrando ${triples.length} de ${stats.total_triples} triples.
      <span style="color:var(--accent-green)">Verde = con coincidencia</span>,
      <span style="color:var(--text-muted)">gris = literal</span>
    </p>
    <div class="triples-container">
      <div class="triples-grid">
        ${triples.map(([offset, len, next]) => `
          <div class="triple-badge ${len > 0 ? 'has-match' : ''}" title="offset=${offset} length=${len} next='${escapeHtml(next)}'">
            (<span class="triple-offset">${offset}</span>,<span class="triple-len">${len}</span>,<span class="triple-next">${escapeHtml(next === "" ? "∅" : next)}</span>)
          </div>`).join("")}
      </div>
    </div>`;
}

function renderPasos(pasos) {
  if (!pasos || pasos.length === 0) {
    return "<p style='color:var(--text-muted)'>Sin datos de proceso disponibles</p>";
  }
  return `
    <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:12px">
      Primeros ${pasos.length} pasos del algoritmo
    </p>
    <div class="steps-container">
      <div style="display:grid;grid-template-columns:40px 1fr 1fr auto;gap:10px;padding:6px 10px;
                  font-size:0.72rem;text-transform:uppercase;color:var(--text-muted);letter-spacing:.5px;
                  border-bottom:1px solid var(--border);font-weight:700">
        <span>#</span><span>Ventana (←)</span><span>Buffer (→)</span><span>Triple</span>
      </div>
      ${pasos.map((p) => `
        <div class="step-item">
          <span class="step-pos">${p.pos}</span>
          <span class="step-window" title="Ventana: '${escapeHtml(p.ventana)}'">${escapeHtml(p.ventana) || "<vacía>"}</span>
          <span class="step-buffer">${escapeHtml(p.buffer)}</span>
          <span class="step-triple">${escapeHtml(p.triple)}</span>
        </div>`).join("")}
    </div>`;
}

function renderStatsLZ77(stats) {
  const pctMatch = stats.total_triples > 0
    ? Math.round((stats.triples_con_coincidencia / stats.total_triples) * 100)
    : 0;
  return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div>
        <h4 style="font-size:0.85rem;color:var(--text-muted);margin-bottom:12px">TRIPLES GENERADOS</h4>
        ${barStat("Total triples", stats.total_triples, stats.total_triples, "var(--accent)")}
        ${barStat("Con coincidencia", stats.triples_con_coincidencia, stats.total_triples, "var(--accent-green)")}
        ${barStat("Literales", stats.triples_literales, stats.total_triples, "var(--accent-blue)")}
      </div>
      <div>
        <h4 style="font-size:0.85rem;color:var(--text-muted);margin-bottom:12px">CONFIGURACIÓN</h4>
        <div class="compare-row">
          <span class="compare-label">Tamaño ventana</span>
          <span class="compare-value">${stats.tam_ventana} chars</span>
        </div>
        <div class="compare-row">
          <span class="compare-label">% con coincidencia</span>
          <span class="compare-value" style="color:var(--accent-green)">${pctMatch}%</span>
        </div>
        <div class="compare-row">
          <span class="compare-label">Original</span>
          <span class="compare-value">${formatBytes(stats.tam_original)}</span>
        </div>
        <div class="compare-row">
          <span class="compare-label">Comprimido</span>
          <span class="compare-value">${formatBytes(stats.tam_comprimido)}</span>
        </div>
      </div>
    </div>`;
}

function barStat(label, val, max, color) {
  const pct = max > 0 ? Math.round((val / max) * 100) : 0;
  return `
    <div style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px">
        <span style="color:var(--text-muted)">${label}</span>
        <span style="font-family:var(--font-mono);color:${color}">${val.toLocaleString()}</span>
      </div>
      <div style="background:var(--bg);height:6px;border-radius:3px">
        <div style="background:${color};height:100%;width:${pct}%;border-radius:3px"></div>
      </div>
    </div>`;
}

// ── SISTEMA DE TABS ───────────────────────────────────────────
function renderizarTabs(tabs, renderContenido) {
  const tabsEl = $("#viz-tabs");
  const contentEl = $("#viz-content");

  tabsEl.innerHTML = tabs.map((t, i) => `
    <button class="viz-tab ${i === 0 ? "active" : ""}" data-tab="${t.id}">${t.label}</button>
  `).join("");

  function activarTab(tabId) {
    $$(".viz-tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tabId));
    contentEl.innerHTML = renderContenido(tabId);
  }

  $$(".viz-tab").forEach((btn) => {
    btn.addEventListener("click", () => activarTab(btn.dataset.tab));
  });

  activarTab(tabs[0].id);
}

// ── DESCARGAS ─────────────────────────────────────────────────
$("#btn-dl-comprimido").addEventListener("click", async () => {
  if (!estado.resultadoCompresion) return;
  showLoader("Preparando descarga...");
  try {
    const resp = await fetch("/api/descargar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: "comprimido",
        algoritmo: estado.algoritmo,
        contenido: estado.resultadoCompresion.datos_comprimidos,
        metadatos: estado.resultadoCompresion.metadatos || "",
        nombre: "comprimido",
      }),
    });
    const blob = await resp.blob();
    const cd = resp.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : "comprimido.json";
    descargarBlob(blob, filename);
    showToast("Archivo comprimido descargado", "success");
  } catch (err) {
    showToast("Error al descargar: " + err.message, "error");
  } finally {
    hideLoader();
  }
});

$("#btn-dl-descomprimido").addEventListener("click", async () => {
  if (!estado.textoRecuperado) return;
  showLoader("Preparando descarga...");
  try {
    const resp = await fetch("/api/descargar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: "descomprimido",
        algoritmo: estado.algoritmo,
        contenido: estado.textoRecuperado,
        nombre: "recuperado",
      }),
    });
    const blob = await resp.blob();
    descargarBlob(blob, "archivo.recuperado.txt");
    showToast("Archivo recuperado descargado", "success");
  } catch (err) {
    showToast("Error al descargar: " + err.message, "error");
  } finally {
    hideLoader();
  }
});

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function cargarArchivoComprimido() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    showLoader("Cargando archivo comprimido...");
    
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const paquete = JSON.parse(ev.target.result);
        
        // Validar estructura del archivo
        if (!paquete.algoritmo || !paquete.datos) {
          throw new Error("Archivo inválido: falta algoritmo o datos");
        }
        
        // Actualizar estado global
        estado.algoritmo = paquete.algoritmo;
        estado.resultadoCompresion = {
          algoritmo: paquete.algoritmo,
          datos_comprimidos: paquete.datos,
          metadatos: paquete.metadatos || "",
        };
        estado.texto = "";  // Limpiar texto original
        
        // Marcar el radio button correspondiente
        document.querySelector(`input[name="algoritmo"][value="${paquete.algoritmo}"]`).checked = true;
        
        // Mostrar información del archivo cargado
        mostrarInfoArchivoComprimido(file, paquete);
        
        // Habilitar botón de descomprimir
        $("#btn-descomprimir").disabled = false;
        
        // Limpiar resultados anteriores y mostrar mensaje
        $("#resultados").classList.remove("hidden");
        $("#validacion-banner").classList.add("hidden");
        
        showToast(`Archivo comprimido cargado: ${file.name}`, "success");
        
      } catch (err) {
        showToast("Error al cargar: " + err.message, "error");
      } finally {
        hideLoader();
      }
    };
    reader.onerror = () => {
      hideLoader();
      showToast("Error leyendo el archivo", "error");
    };
    reader.readAsText(file);
  };
  input.click();
}

function mostrarInfoArchivoComprimido(file, paquete) {
  // Crear o actualizar un banner de información
  let infoBanner = $("#archivo-comprimido-info");
  if (!infoBanner) {
    const banner = document.createElement("div");
    banner.id = "archivo-comprimido-info";
    banner.className = "archivo-info";
    // Insertar después del dropzone o al inicio de resultados
    const resultados = $("#resultados");
    if (resultados) {
      resultados.parentNode.insertBefore(banner, resultados);
    }
    infoBanner = $("#archivo-comprimido-info");
  }
  
  const tamañoKB = (file.size / 1024).toFixed(2);
  infoBanner.innerHTML = `
    <span class="file-icon">🗜️</span>
    <div>
      <strong>${file.name}</strong>
      <div style="color:var(--text-muted);font-size:0.75rem">
        Algoritmo: ${paquete.algoritmo.toUpperCase()} · ${tamañoKB} KB
        ${paquete.metadatos ? '<br>Metadatos incluidos ✓' : ''}
      </div>
    </div>
    <button id="btn-cerrar-info" style="margin-left:auto;background:none;border:none;color:var(--text-muted);cursor:pointer">✕</button>
  `;
  infoBanner.classList.remove("hidden");
  
  const closeBtn = $("#btn-cerrar-info");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => infoBanner.classList.add("hidden"));
  }
}

// ── COMPARADOR ────────────────────────────────────────────────
$("#btn-comparar").addEventListener("click", async () => {
  const texto = $("#texto-comparar").value;
  if (!texto.trim()) {
    showToast("Ingresa texto para comparar", "error");
    return;
  }

  showLoader("Comparando algoritmos...");

  try {
    const data = await fetchAPI("/api/comparar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto }),
    });

    renderizarComparacion(data);
    showToast("Comparación completada", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    hideLoader();
  }
});

function renderizarComparacion(data) {
  const { huffman, lz77 } = data;
  const resultados = $("#comparacion-resultados");
  resultados.classList.remove("hidden");

  const huffWinSize = huffman.tam_comprimido <= lz77.tam_comprimido;
  const huffWinTime = huffman.tiempo_ms <= lz77.tiempo_ms;
  const huffWinPct = huffman.porcentaje >= lz77.porcentaje;

  $("#comparison-grid").innerHTML = `
    <div class="compare-card">
      <h3>🌳 Huffman</h3>
      ${compareRow("Tam. original", formatBytes(huffman.tam_original))}
      ${compareRow("Tam. comprimido", formatBytes(huffman.tam_comprimido), huffWinSize ? "MEJOR" : "")}
      ${compareRow("Reducción", `${huffman.porcentaje}%`, huffWinPct ? "MEJOR" : "")}
      ${compareRow("Tiempo", `${huffman.tiempo_ms}ms`, huffWinTime ? "MÁS RÁPIDO" : "")}
      ${compareRow("Chars únicos", huffman.chars_unicos)}
    </div>
    <div class="compare-card lz77">
      <h3>🪟 LZ77</h3>
      ${compareRow("Tam. original", formatBytes(lz77.tam_original))}
      ${compareRow("Tam. comprimido", formatBytes(lz77.tam_comprimido), !huffWinSize ? "MEJOR" : "")}
      ${compareRow("Reducción", `${lz77.porcentaje}%`, !huffWinPct ? "MEJOR" : "")}
      ${compareRow("Tiempo", `${lz77.tiempo_ms}ms`, !huffWinTime ? "MÁS RÁPIDO" : "")}
      ${compareRow("Total triples", lz77.total_triples)}
    </div>`;

  // Gráfico
  renderizarGrafico(huffman, lz77);

  // Diferencias conceptuales
  $(".differences-content").innerHTML = `
    <div class="diff-col">
      <h4>🌳 Huffman</h4>
      <ul>
        <li>Comprime símbolo por símbolo</li>
        <li>Más eficaz con distribución desigual de caracteres</li>
        <li>Requiere enviar tabla de códigos junto a los datos</li>
        <li>Tiempo de compresión predecible y generalmente rápido</li>
        <li>Ideal para: texto natural, archivos de código</li>
      </ul>
    </div>
    <div class="diff-col lz77">
      <h4>🪟 LZ77</h4>
      <ul>
        <li>Comprime secuencias repetidas con referencias</li>
        <li>Más eficaz en textos con patrones repetidos (ej: HTML)</li>
        <li>No necesita tabla extra, todo está en los triples</li>
        <li>Ventana deslizante limita las referencias disponibles</li>
        <li>Ideal para: binarios, HTML, código con repetición</li>
      </ul>
    </div>`;
}

function compareRow(label, val, badge = "") {
  return `
    <div class="compare-row">
      <span class="compare-label">${label}</span>
      <span class="compare-value">
        ${val}
        ${badge ? `<span class="winner-badge">★ ${badge}</span>` : ""}
      </span>
    </div>`;
}

function renderizarGrafico(huffman, lz77) {
  const ctx = $("#chart-comparacion");
  if (!ctx) return;

  if (estado.chart) {
    estado.chart.destroy();
  }

  estado.chart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Tamaño original (KB)", "Comprimido (KB)", "Tiempo (ms)", "Reducción (%)"],
      datasets: [
        {
          label: "Huffman",
          data: [
            huffman.tam_original / 1024,
            huffman.tam_comprimido / 1024,
            huffman.tiempo_ms,
            Math.max(0, huffman.porcentaje),
          ],
          backgroundColor: "rgba(240,165,0,0.7)",
          borderColor: "rgba(240,165,0,1)",
          borderWidth: 1,
        },
        {
          label: "LZ77",
          data: [
            lz77.tam_original / 1024,
            lz77.tam_comprimido / 1024,
            lz77.tiempo_ms,
            Math.max(0, lz77.porcentaje),
          ],
          backgroundColor: "rgba(64,144,224,0.7)",
          borderColor: "rgba(64,144,224,1)",
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: "#e2e4f0" } },
      },
      scales: {
        x: { ticks: { color: "#6b7094" }, grid: { color: "#2a2d40" } },
        y: { ticks: { color: "#6b7094" }, grid: { color: "#2a2d40" } },
      },
    },
  });
}

// ── UTILS ─────────────────────────────────────────────────────
function escapeHtml(str) {
  if (typeof str !== "string") return str;
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── INIT ──────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  // Texto de ejemplo por defecto
  $("#texto-input").value = "AABABCABCDABCDE compresión sin pérdida con Huffman y LZ77";
  $("#texto-input").dispatchEvent(new Event("input"));
    // Nuevo: Manejador para cargar archivo comprimido
  $("#btn-cargar-comprimido").addEventListener("click", cargarArchivoComprimido);
  console.log("CompressorEdu cargado ✓");
});
