"""
Implementación del algoritmo de compresión LZ77.
LZ77 usa una ventana deslizante para detectar y referenciar patrones repetidos
mediante triples (offset, longitud, siguiente_caracter).
"""

import json
import time


def comprimir(texto, tam_ventana=4096, tam_buffer=64):
    """
    Comprime el texto usando el algoritmo LZ77.

    Parámetros:
    - texto: texto a comprimir
    - tam_ventana: tamaño de la ventana de búsqueda (lookback)
    - tam_buffer: tamaño del buffer de lectura anticipada (lookahead)

    Retorna lista de triples (offset, longitud, siguiente_caracter).
    """
    inicio = time.time()

    if not texto:
        return None

    triples = []
    pasos_visualizacion = []  # Para mostrar el proceso paso a paso
    pos = 0

    while pos < len(texto):
        # Definir ventana de búsqueda (hacia atrás)
        inicio_ventana = max(0, pos - tam_ventana)
        ventana = texto[inicio_ventana:pos]

        # Definir buffer de lectura anticipada
        buffer = texto[pos:pos + tam_buffer]

        # Buscar la coincidencia más larga en la ventana
        mejor_offset = 0
        mejor_longitud = 0

        for longitud in range(len(buffer), 0, -1):
            patron = buffer[:longitud]
            idx = ventana.rfind(patron)
            if idx != -1:
                mejor_offset = len(ventana) - idx
                mejor_longitud = longitud
                break

        # Siguiente carácter después de la coincidencia
        siguiente_pos = pos + mejor_longitud
        siguiente_char = texto[siguiente_pos] if siguiente_pos < len(texto) else ""

        triple = (mejor_offset, mejor_longitud, siguiente_char)
        triples.append(triple)

        # Guardar paso para visualización (solo primeros 30 pasos)
        if len(pasos_visualizacion) < 30:
            pasos_visualizacion.append({
                "pos": pos,
                "ventana": ventana[-20:] if len(ventana) > 20 else ventana,
                "buffer": buffer[:10],
                "offset": mejor_offset,
                "longitud": mejor_longitud,
                "siguiente": siguiente_char,
                "triple": f"({mejor_offset},{mejor_longitud},{repr(siguiente_char)})"
            })

        # Avanzar: longitud de coincidencia + 1 carácter literal
        avance = mejor_longitud + 1
        if avance == 1 and not siguiente_char:
            avance = 1  # caso extremo al final
        pos += avance
        if siguiente_char == "" and mejor_longitud > 0:
            # Fin del texto sin carácter siguiente
            break

    # Serializar los triples a JSON para almacenamiento
    datos_serializados = json.dumps(triples, ensure_ascii=False)

    tiempo = time.time() - inicio

    tam_original = len(texto.encode("utf-8"))
    tam_comprimido = len(datos_serializados.encode("utf-8"))

    # Estadísticas de los triples
    triples_con_coincidencia = sum(1 for t in triples if t[1] > 0)
    triples_literales = sum(1 for t in triples if t[1] == 0)

    return {
        "triples": triples,
        "datos_serializados": datos_serializados,
        "pasos_visualizacion": pasos_visualizacion,
        "tam_original": tam_original,
        "tam_comprimido": tam_comprimido,
        "porcentaje": round((1 - tam_comprimido / tam_original) * 100, 2) if tam_original > 0 else 0,
        "tiempo": round(tiempo * 1000, 3),
        "tam_ventana": tam_ventana,
        "tam_buffer": tam_buffer,
        "total_triples": len(triples),
        "triples_con_coincidencia": triples_con_coincidencia,
        "triples_literales": triples_literales,
    }

def descomprimir(datos_serializados):
    """
    Descomprime datos comprimidos con LZ77.
    Reconstruye el texto a partir de los triples (offset, longitud, siguiente).
    """
    triples = json.loads(datos_serializados)
    texto = []

    for offset, longitud, siguiente in triples:
        if longitud > 0 and offset > 0:
            # Posición de inicio de la coincidencia en el texto reconstruido
            pos_inicio = len(texto) - offset
            for i in range(longitud):
                # Copiado carácter a carácter (permite auto-referencia)
                texto.append(texto[pos_inicio + i])

        if siguiente:
            texto.append(siguiente)

    return "".join(texto)