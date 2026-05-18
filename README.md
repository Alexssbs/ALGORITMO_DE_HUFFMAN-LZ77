# CompressorEdu — Compresión Sin Pérdida
### Aplicación educativa sobre Huffman & LZ77

Una aplicación web interactiva que enseña y demuestra dos algoritmos clásicos de compresión sin pérdida: **Huffman** y **LZ77**.

---

## 🚀 Instalación y Ejecución

### Requisitos previos
- Python 3.8 o superior
- pip

### 1. Clonar / descomprimir el proyecto
```bash
cd compression_app
```

### 2. (Opcional) Crear entorno virtual
```bash
python -m venv venv
# Linux/Mac:
source venv/bin/activate
# Windows:
venv\Scripts\activate
```

### 3. Instalar dependencias
```bash
pip install -r requirements.txt
```

### 4. Ejecutar el servidor
```bash
python app.py
```

### 5. Abrir en el navegador
```
http://localhost:5000
```

---

## 📁 Estructura del proyecto

```
compression_app/
├── app.py              # Servidor Flask (endpoints API)
├── huffman.py          # Implementación algoritmo Huffman
├── lz77.py             # Implementación algoritmo LZ77
├── requirements.txt    # Dependencias Python
├── README.md           # Este archivo
├── static/
│   ├── css/
│   │   └── styles.css  # Estilos de la interfaz
│   └── js/
│       └── app.js      # Lógica del frontend
└── templates/
    └── index.html      # Plantilla HTML principal
```

---

## 🔧 Funcionalidades

### Compresor
- **Entrada**: texto manual o carga de archivos (.txt, .py, .java, .html, .css, .js, .csv, .json y más)
- **Algoritmos**: Huffman y LZ77 (seleccionable)
- **Salida**: estadísticas de compresión + visualizaciones educativas
- **Descarga**: archivos comprimidos y descomprimidos
- **Validación**: verificación automática `original == recuperado`

### Visualizaciones Huffman
- Tabla de frecuencias de caracteres
- Tabla de códigos binarios asignados
- Árbol binario de Huffman (SVG interactivo)
- Representación de bits comprimidos

### Visualizaciones LZ77
- Tabla de triples `(offset, longitud, siguiente)`
- Proceso paso a paso (ventana + buffer + coincidencia)
- Estadísticas de triples con/sin coincidencia

### Comparador
- Ejecuta ambos algoritmos sobre el mismo texto
- Gráfico de barras comparativo (Chart.js)
- Tabla de métricas: tamaño, reducción, tiempo
- Explicación de diferencias conceptuales

### Sección Teoría
- Descripción de cada algoritmo con ejemplos
- Tabla comparativa de características
- Ventajas y desventajas

---

## 📡 API Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/` | Página principal |
| POST | `/api/comprimir` | Comprimir texto/archivo |
| POST | `/api/descomprimir` | Descomprimir datos |
| POST | `/api/comparar` | Comparar ambos algoritmos |
| POST | `/api/descargar` | Descargar archivo |

---

## 🧠 Algoritmos

### Huffman (1952)
Asigna códigos binarios de longitud variable: menor longitud a los caracteres más frecuentes. Es óptimo para compresión símbolo a símbolo.

**Mejor para**: texto natural, código fuente con distribución desigual de caracteres.

### LZ77 (1977)
Usa una ventana deslizante para reemplazar secuencias repetidas con referencias `(offset, longitud, siguiente)`.

**Mejor para**: archivos con secuencias repetidas largas (HTML, XML, datos estructurados).

---

## 📝 Notas técnicas

- Los datos comprimidos por Huffman se transportan como Base64 (para compatibilidad JSON)
- LZ77 serializa los triples como JSON
- Los archivos descargados incluyen todos los metadatos necesarios para descomprimir
- Tamaño máximo: 500KB para compresión, 200KB para comparación
- Archivos soportados: `.txt .py .java .html .css .js .csv .json .md .xml .yaml .ts .tsx .c .cpp .rs .go .rb .php .sh .sql`
