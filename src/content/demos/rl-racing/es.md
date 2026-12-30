## El problema

Seis maneras de producir un piloto, comparadas en una misma pista y con las mismas reglas: una política aleatoria, una heurística escrita a mano, Q-learning tabular, una estrategia evolutiva (1+λ), DQN y PPO. Quien visita la página maneja el mismo auto con los mismos controles, así que la tabla de posiciones tiene una referencia humana.

## El entorno

Un auto visto desde arriba en una pista cerrada. Veinte veces por segundo el piloto ve once números (rayos de distancia, velocidad, si el auto está sobre el asfalto) y elige una de nueve acciones: doblar a la izquierda, seguir derecho o doblar a la derecha, combinado con frenar, soltar o acelerar. Una carrera es una vuelta con largada detenida y un límite de 60 s. No hay conjunto de datos: cada método aprende de su propio manejo en el simulador.

## Líneas de base

- **Aleatorio** es el piso: 29 m en el minuto.
- **La heurística** son tres reglas escritas a mano sobre los mismos once números. Dobla hacia el lado donde los rayos ven más lugar. Calcula la velocidad máxima desde la que todavía puede frenar antes de lo que tiene adelante: frena si va más rápido y acelera si va más lento. Y si pisa el pasto, baja a 4 m/s y dobla hacia el lado con menos lugar para volver a la pista. Sus constantes se eligieron a mano sobre esta misma pista. Da la vuelta en 34,66 s y sirve de vara para los métodos que aprenden.

## La recompensa, y lo que se rompió en el camino

La recompensa pasó por cinco versiones antes de que el entrenamiento empezara en serio.

| Versión | Paga | Cómo se rompió |
| --- | --- | --- |
| 1 | Avance menos un costo por paso | El costo no cambia nada: todos los episodios duran lo mismo |
| 2 | Avance en cualquier lado | Acelerador a fondo en línea recta: 222 m, 133 de ellos alejándose por el pasto |
| 3 | Avance solo sobre el asfalto | Adelante por el asfalto, atrás por el pasto, y de nuevo |
| 4 | Solo terreno nuevo sobre el asfalto | No se rompió, pero depende de un registro que el auto no puede observar |
| 5 | Avance con signo menos una penalidad por cada paso en el pasto | La que se usó |

En las tres primeras el piloto hizo lo que la recompensa pagaba, no lo que se buscaba:

- **Versión 1.** El costo por paso quería apurar al piloto, pero una carrera dura siempre 60 s: ni salirse de la pista ni cruzar la meta la terminan. Todos pagan el mismo costo total, así que no distingue a un piloto de otro. Se descartó por este argumento, sin experimento.
- **Versión 2.** El avance se mide proyectando el auto sobre la línea central de la pista, esté donde esté. Un auto que sale derecho por el pasto sigue cobrando mientras esa proyección avance. El piloto aceleró a fondo sin doblar: 222 m en 60 s, 133 de ellos alejándose por el pasto.
- **Versión 3.** Al pagar solo sobre el asfalto, volver hacia atrás por el pasto dejó de costar. El piloto avanzaba por el asfalto, retrocedía por el pasto y volvía a cobrar el mismo tramo: en la corrida guardada, 147 m hacia adelante y 157 hacia atrás.
- **Versión 4.** Paga cada tramo solo la primera vez que se recorre, y eso cierra el truco anterior. Pero exige llevar la cuenta de por dónde ya pasó el auto, que no está entre los once números que el piloto ve. Se descartó por un principio: la recompensa depende solo de lo que el auto puede percibir.

La penalidad quedó en 2 después de volver a puntuar corridas guardadas: con 1, un circuito que corta por el pasto interior todavía ganaba más que manejar lento y limpio, y recién empata en 1,56.

## Resultados

Último checkpoint después de 2.000.000 de pasos, cinco semillas por método.

| Método | Corrida mediana | Semillas con vuelta |
| --- | --- | --- |
| PPO | 28,12 s | 5 de 5 |
| DQN | 31,12 s | 5 de 5 |
| Heurística | 34,66 s | 5 de 5 |
| Q-learning (tabular) | 43,91 s | 5 de 5 |
| ES (1+λ) | 88 m, sin vuelta | 2 de 5 |
| Aleatorio | 29 m, sin vuelta | 0 de 5 |

## Qué falló

- **La estrategia evolutiva es frágil.** Completa la vuelta en dos semillas de cinco, y su fantasma, que es la corrida mediana, se queda en 88 m. Empezó como el método de entropía cruzada y el ajuste terminó en un solo sobreviviente, así que se publica con el nombre de lo que terminó siendo. Además se le probaron 34 configuraciones contra 14 de los otros métodos, y entrena casi sobre la misma corrida con la que se la juzga. En 30 semillas más, corridas solo para este método y fuera del ranking, 14 completan la vuelta (intervalo de 95 %: 28 % a 66 %).
- **DQN no se asienta.** Cada una de sus cinco semillas termina entre 1,6 y 4,1 s más lenta que su propio mejor checkpoint. La causa no se aisló. La versión publicada es Double DQN con tasa de aprendizaje decreciente y recorte de gradiente, elegida por el ajuste; no se hizo ninguna ablación, así que nada de esto dice que Double DQN ayude.
- **PPO se estancó con su primera configuración**, cerca de los 285 m y sin vuelta, y completó la vuelta con los valores por defecto de una biblioteca de referencia. La causa probable era la configuración; no quedó demostrado.
- **La galería de reward hacking encontró un exploit en cuatro.** Se entrenó PPO con cuatro recompensas mal especificadas, con una predicción escrita antes de cada una. Solo se explotó la recompensa que no paga por nada: el auto se queda estacionado. Las otras tres predicciones quedaron refutadas al final del entrenamiento y se muestran como refutadas. Al principio del entrenamiento (100.000 de 1.000.000 de pasos) esos autos sí salen del asfalto, con tres salvedades: ese checkpoint se eligió después de ver los números, un auto que recién empieza y está en el pasto también es un auto que todavía no sabe doblar, y hay tres semillas por recompensa.
