"""
Implementación del algoritmo de compresión Huffman.
Huffman es un algoritmo de compresión sin pérdida basado en frecuencias de caracteres.
Construye un árbol binario donde los caracteres más frecuentes tienen códigos más cortos.
"""

import heapq
import json
import time
from collections import Counter


class NodoHuffman:
    """Nodo del árbol binario de Huffman."""

    def __init__(self, caracter, frecuencia):
        self.caracter = caracter
        self.frecuencia = frecuencia
        self.izquierda = None
        self.derecha = None

    def __lt__(self, otro):
        return self.frecuencia < otro.frecuencia

    def __eq__(self, otro):
        return self.frecuencia == otro.frecuencia


def calcular_frecuencias(texto):
    """Calcula la frecuencia de cada carácter en el texto."""
    return dict(Counter(texto))


def construir_arbol(frecuencias):
    """
    Construye el árbol de Huffman usando una cola de prioridad (min-heap).
    Los nodos con menor frecuencia se ubican más profundo en el árbol.
    """
    heap = [NodoHuffman(car, freq) for car, freq in frecuencias.items()]
    heapq.heapify(heap)

    # Si solo hay un carácter único
    if len(heap) == 1:
        nodo = heapq.heappop(heap)
        raiz = NodoHuffman(None, nodo.frecuencia)
        raiz.izquierda = nodo
        heapq.heappush(heap, raiz)

    while len(heap) > 1:
        izq = heapq.heappop(heap)
        der = heapq.heappop(heap)
        interno = NodoHuffman(None, izq.frecuencia + der.frecuencia)
        interno.izquierda = izq
        interno.derecha = der
        heapq.heappush(heap, interno)

    return heap[0] if heap else None


def generar_codigos(nodo, prefijo="", codigos=None):
    """Genera los códigos binarios de Huffman recorriendo el árbol."""
    if codigos is None:
        codigos = {}

    if nodo is None:
        return codigos

    if nodo.caracter is not None:
        codigos[nodo.caracter] = prefijo if prefijo else "0"
    else:
        generar_codigos(nodo.izquierda, prefijo + "0", codigos)
        generar_codigos(nodo.derecha, prefijo + "1", codigos)

    return codigos


def arbol_a_dict(nodo):
    """Convierte el árbol de Huffman a un diccionario para visualización JSON."""
    if nodo is None:
        return None

    resultado = {
        "frecuencia": nodo.frecuencia,
        "caracter": repr(nodo.caracter) if nodo.caracter is not None else None,
        "izquierda": arbol_a_dict(nodo.izquierda),
        "derecha": arbol_a_dict(nodo.derecha),
    }
    return resultado


def comprimir(texto):
    """
    Comprime el texto usando el algoritmo Huffman.
    Retorna los datos comprimidos y metadatos para visualización.
    """
    inicio = time.time()

    if not texto:
        return None

    frecuencias = calcular_frecuencias(texto)
    raiz = construir_arbol(frecuencias)
    codigos = generar_codigos(raiz)

    # Generar string de bits comprimido
    bits = "".join(codigos[car] for car in texto)

    # Calcular padding para completar bytes
    padding = (8 - len(bits) % 8) % 8
    bits_padded = bits + "0" * padding

    # Convertir a bytes
    datos_comprimidos = bytearray()
    for i in range(0, len(bits_padded), 8):
        byte = int(bits_padded[i:i+8], 2)
        datos_comprimidos.append(byte)

    # Serializar metadatos (tabla de códigos + padding)
    metadatos = json.dumps({
        "codigos": codigos,
        "padding": padding,
        "longitud_original": len(texto)
    }, ensure_ascii=False)

    tiempo = time.time() - inicio

    # Tamaños en bytes
    tam_original = len(texto.encode("utf-8"))
    tam_comprimido = len(datos_comprimidos) + len(metadatos.encode("utf-8"))

    return {
        "datos_bytes": bytes(datos_comprimidos),
        "metadatos": metadatos,
        "frecuencias": frecuencias,
        "codigos": codigos,
        "arbol": arbol_a_dict(raiz),
        "bits_ejemplo": bits[:200] + ("..." if len(bits) > 200 else ""),
        "tam_original": tam_original,
        "tam_comprimido": tam_comprimido,
        "porcentaje": round((1 - tam_comprimido / tam_original) * 100, 2) if tam_original > 0 else 0,
        "tiempo": round(tiempo * 1000, 3),
        "padding": padding,
    }


def descomprimir(datos_bytes, metadatos_str):
    """
    Descomprime datos comprimidos con Huffman.
    Reconstruye el texto original a partir de los bytes y la tabla de códigos.
    """
    metadatos = json.loads(metadatos_str)
    codigos = metadatos["codigos"]
    padding = metadatos["padding"]

    # Reconstruir string de bits
    bits = "".join(format(byte, "08b") for byte in datos_bytes)

    # Remover padding
    if padding > 0:
        bits = bits[:-padding]

    # Invertir tabla de códigos (código → carácter)
    codigos_inversos = {v: k for k, v in codigos.items()}

    # Decodificar
    texto = []
    codigo_actual = ""
    for bit in bits:
        codigo_actual += bit
        if codigo_actual in codigos_inversos:
            texto.append(codigos_inversos[codigo_actual])
            codigo_actual = ""

    return "".join(texto)
