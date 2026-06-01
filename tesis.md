# Tesis
Toda esta hoja de ruta y su orden están basados en una idea principal: la abstracción.

En informática, la abstracción es el proceso de eliminar la gestión manual de ciertos procesos para simplificar una tarea. Cuando se habla de *capas de abstraccion*, lo que se está haciendo es clasificar la tecnología en distintos "grupos" en función de su nivel de abstracción.

Este roadmap se basa en la premisa de que es **mucho más fácil** subir capas que bajarlas. Aunque entender, y sobre todo saber manejar, conceptos bajos pueda suponer un reto más grande al principio, cuánto más se profundiza en informática más aumenta el valor de ese conocimiento. Comprender bien cimientos que sostienen la capa superior hace mucho más fácil entender la tecnología, y desarrolla un criterio más completo.

En definitiva, ganar una base sólida y empezar a construir hacia arriba es mejor que hacer tejados en el cielo e intentar cimentarlos.

## Matices honestos sobre la estructura

La validación académica del roadmap (ver `RESEARCH.md`) deja claros tres límites de la metáfora del "árbol invertido con un único eje". Conviene asumirlos abiertamente en lugar de pretender que un solo eje captura todo:

1. **Es un DAG, no un árbol.** Hay nodos con varios padres (intersecciones reales entre paths: criptografía, matemáticas para ML, sistemas distribuidos, teoría de la información…). La estructura es un grafo dirigido acíclico de prerrequisitos; la palabra "árbol" es una simplificación narrativa, no la realidad topológica.

2. **El eje vertical mezcla dos ejes distintos.** No es solo "abstracción": conviven (a) la **cercanía al hardware** (de la puerta NAND al software) y (b) el **rigor de razonamiento / diseño** (p. ej. la programación funcional es *más* abstracta que C, pero se coloca antes por su valor formativo). Un nodo puede ser poco abstracto pero de nivel avanzado. Además hay conocimiento **transversal** (ética, control de versiones, accesibilidad, comunicación) que es fundacional en sentido formativo pero no tiene una capa de abstracción natural: se ancla pronto en el tronco, no porque sea "lo menos abstracto".

3. **La raíz es una elección de diseño, no una verdad curricular universal.** Arrancar por `arquitectura-de-ordenadores-1` (estilo nand2tetris) es coherente con esta tesis y excelente para un perfil autodidacta orientado a fundamentos, pero **no es la convención mayoritaria** (la mayoría de currículos arrancan por programación). Por eso se añade `pensamiento-computacional` (Wing/Denning) como **segunda raíz / punto de entrada conceptual** de bajo coste cognitivo, conectada al tronco antes de la arquitectura: abstracción y descomposición como lo verdaderamente fundacional.