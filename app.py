"""
Servidor Flask para la aplicación educativa de compresión sin pérdida.
Provee endpoints para comprimir y descomprimir usando Huffman y LZ77.
"""

import base64
import io
import json
import os

from flask import Flask, jsonify, render_template, request, send_file
from flask_cors import CORS

import huffman
import lz77

app = Flask(__name__)
CORS(app)

# Extensiones de archivo permitidas
EXTENSIONES_PERMITIDAS = {
    "txt", "py", "java", "html", "css", "js",
    "csv", "json", "md", "xml", "yaml", "yml",
    "ts", "jsx", "tsx", "c", "cpp", "h", "rs",
    "go", "rb", "php", "swift", "kt", "sh", "sql"
}

def extension_permitida(nombre_archivo):
    return "." in nombre_archivo and \
        nombre_archivo.rsplit(".", 1)[1].lower() in EXTENSIONES_PERMITIDAS


@app.route("/")
def index():
    """Página principal de la aplicación."""
    return render_template("index.html")


@app.route("/api/comprimir", methods=["POST"])
def comprimir():
    """
    Endpoint para comprimir texto o archivo.
    Acepta JSON con: { texto, algoritmo } o multipart con archivo.
    """
    try:
        # Obtener texto desde JSON o archivo
        if request.is_json:
            datos = request.get_json()
            texto = datos.get("texto", "")
            algoritmo = datos.get("algoritmo", "huffman")
        else:
            algoritmo = request.form.get("algoritmo", "huffman")
            if "archivo" in request.files:
                archivo = request.files["archivo"]
                if archivo.filename == "":
                    return jsonify({"error": "No se seleccionó archivo"}), 400
                if not extension_permitida(archivo.filename):
                    return jsonify({"error": "Tipo de archivo no permitido"}), 400
                texto = archivo.read().decode("utf-8", errors="replace")
            else:
                texto = request.form.get("texto", "")

        if not texto:
            return jsonify({"error": "No se proporcionó texto para comprimir"}), 400

        if len(texto) > 500_000:
            return jsonify({"error": "El texto es demasiado grande (máx. 500KB)"}), 400

        # Comprimir según el algoritmo elegido

        if algoritmo == "huffman":
            resultado = huffman.comprimir(texto)
            if resultado is None:
                return jsonify({"error": "No se pudo comprimir el texto"}), 500

            # Encodear datos binarios a base64 para JSON transport
            datos_b64 = base64.b64encode(resultado["datos_bytes"]).decode("ascii")

            return jsonify({
                "exito": True,
                "algoritmo": "huffman",
                "datos_comprimidos": datos_b64,
                "metadatos": resultado["metadatos"],
                "frecuencias": resultado["frecuencias"],
                "codigos": resultado["codigos"],
                "arbol": resultado["arbol"],
                "bits_ejemplo": resultado["bits_ejemplo"],
                "estadisticas": {
                    "tam_original": resultado["tam_original"],
                    "tam_comprimido": resultado["tam_comprimido"],
                    "porcentaje": resultado["porcentaje"],
                    "tiempo_ms": resultado["tiempo"],
                    "chars_unicos": len(resultado["frecuencias"]),
                }
            })

        elif algoritmo == "lz77":
            resultado = lz77.comprimir(texto)
            if resultado is None:
                return jsonify({"error": "No se pudo comprimir el texto"}), 500

            # Limitar triples mostrados en UI a 100
            triples_ui = resultado["triples"][:100]

            return jsonify({
                "exito": True,
                "algoritmo": "lz77",
                "datos_comprimidos": resultado["datos_serializados"],
                "pasos_visualizacion": resultado["pasos_visualizacion"],
                "triples_muestra": triples_ui,
                "estadisticas": {
                    "tam_original": resultado["tam_original"],
                    "tam_comprimido": resultado["tam_comprimido"],
                    "porcentaje": resultado["porcentaje"],
                    "tiempo_ms": resultado["tiempo"],
                    "total_triples": resultado["total_triples"],
                    "triples_con_coincidencia": resultado["triples_con_coincidencia"],
                    "triples_literales": resultado["triples_literales"],
                    "tam_ventana": resultado["tam_ventana"],
                }
            })

        else:
            return jsonify({"error": "Algoritmo no reconocido"}), 400

    except UnicodeDecodeError:
        return jsonify({"error": "El archivo no es texto válido (UTF-8)"}), 400
    except Exception as e:
        return jsonify({"error": f"Error interno: {str(e)}"}), 500


@app.route("/api/descomprimir", methods=["POST"])
def descomprimir():
    """
    Endpoint para descomprimir datos.
    Acepta JSON con los datos comprimidos y el algoritmo usado.
    """
    try:
        datos = request.get_json()
        algoritmo = datos.get("algoritmo", "huffman")

        if algoritmo == "huffman":
            datos_b64 = datos.get("datos_comprimidos", "")
            metadatos = datos.get("metadatos", "")

            if not datos_b64 or not metadatos:
                return jsonify({"error": "Faltan datos para descomprimir"}), 400

            datos_bytes = base64.b64decode(datos_b64)
            texto_recuperado = huffman.descomprimir(datos_bytes, metadatos)

        elif algoritmo == "lz77":
            datos_comprimidos = datos.get("datos_comprimidos", "")
            if not datos_comprimidos:
                return jsonify({"error": "Faltan datos para descomprimir"}), 400

            texto_recuperado = lz77.descomprimir(datos_comprimidos)

        else:
            return jsonify({"error": "Algoritmo no reconocido"}), 400

        texto_original = datos.get("texto_original", "")
        validacion = texto_recuperado == texto_original if texto_original else None

        return jsonify({
            "exito": True,
            "texto_recuperado": texto_recuperado,
            "longitud": len(texto_recuperado),
            "validacion_exitosa": validacion,
        })

    except Exception as e:
        return jsonify({"error": f"Error al descomprimir: {str(e)}"}), 500


@app.route("/api/comparar", methods=["POST"])
def comparar():
    """
    Comprime con ambos algoritmos y retorna comparativa completa.
    """
    try:
        datos = request.get_json()
        texto = datos.get("texto", "")

        if not texto:
            return jsonify({"error": "No se proporcionó texto"}), 400

        if len(texto) > 200_000:
            return jsonify({"error": "Texto demasiado grande para comparar (máx. 200KB)"}), 400

        res_huffman = huffman.comprimir(texto)
        res_lz77 = lz77.comprimir(texto)

        return jsonify({
            "exito": True,
            "huffman": {
                "tam_original": res_huffman["tam_original"],
                "tam_comprimido": res_huffman["tam_comprimido"],
                "porcentaje": res_huffman["porcentaje"],
                "tiempo_ms": res_huffman["tiempo"],
                "chars_unicos": len(res_huffman["frecuencias"]),
            },
            "lz77": {
                "tam_original": res_lz77["tam_original"],
                "tam_comprimido": res_lz77["tam_comprimido"],
                "porcentaje": res_lz77["porcentaje"],
                "tiempo_ms": res_lz77["tiempo"],
                "total_triples": res_lz77["total_triples"],
            }
        })

    except Exception as e:
        return jsonify({"error": f"Error al comparar: {str(e)}"}), 500


@app.route("/api/descargar", methods=["POST"])
def descargar():
    """
    Genera un archivo descargable con los datos comprimidos o descomprimidos.
    """
    try:
        datos = request.get_json()
        tipo = datos.get("tipo", "comprimido")
        algoritmo = datos.get("algoritmo", "huffman")
        contenido = datos.get("contenido", "")
        nombre_base = datos.get("nombre", "archivo")

        if tipo == "comprimido":
            # Empaquetar datos comprimidos + metadatos en JSON
            paquete = {
                "algoritmo": algoritmo,
                "version": "1.0",
                "datos": contenido,
                "metadatos": datos.get("metadatos", ""),
            }
            contenido_bytes = json.dumps(paquete, ensure_ascii=False, indent=2).encode("utf-8")
            nombre_archivo = f"{nombre_base}.{algoritmo}.comprimido.json"
            mimetype = "application/json"
        else:
            # Texto descomprimido
            contenido_bytes = contenido.encode("utf-8")
            nombre_archivo = f"{nombre_base}.recuperado.txt"
            mimetype = "text/plain"

        buffer = io.BytesIO(contenido_bytes)
        buffer.seek(0)

        return send_file(
            buffer,
            as_attachment=True,
            download_name=nombre_archivo,
            mimetype=mimetype,
        )

    except Exception as e:
        return jsonify({"error": f"Error al generar descarga: {str(e)}"}), 500


if __name__ == "__main__":
    print("=" * 60)
    print("  Aplicación Educativa de Compresión Sin Pérdida")
    print("  Huffman & LZ77")
    print("=" * 60)
    print("  Servidor iniciando en: http://localhost:5000")
    print("=" * 60)
    app.run(debug=True, port=5000)
