## El problema

Seis maneras de producir un piloto, comparadas en una misma pista y con las mismas reglas: una política aleatoria, una heurística escrita a mano, Q-learning tabular, una estrategia evolutiva (1+λ), DQN y PPO. Quien visita la página maneja el mismo auto con los mismos controles, así que la tabla de posiciones tiene una referencia humana.

Los fantasmas son grabaciones. En el navegador no se infiere nada y no interviene ningún modelo servido por terceros: cada corrida se entrenó fuera de línea y las posiciones del auto se guardaron 20 veces por segundo; la página las reproduce interpolando entre una y otra. El auto de quien visita la página lo mueve una copia en TypeScript del simulador, que un test de paridad compara con la de Python dentro de una tolerancia.

## El entorno

Un auto visto desde arriba en una pista cerrada. Veinte veces por segundo el piloto ve once números (rayos de distancia, velocidad, si el auto está sobre el asfalto) y elige una de nueve acciones: doblar a la izquierda, seguir derecho o doblar a la derecha, combinado con frenar, soltar o acelerar. Una carrera es una vuelta con largada detenida y un límite de 60 s. No hay conjunto de datos: cada método aprende de su propio manejo en el simulador.

## Líneas de base

- **Aleatorio** es el piso: 29 m en el minuto.
- **La heurística** son unas pocas reglas escritas a mano sobre los mismos once números: doblar hacia el lado con más lugar y frenar cuando el lugar adelante se acorta. Da la vuelta en 34,66 s, y un método que no le gana no aprendió gran cosa.

## La recompensa, y lo que se rompió en el camino

La recompensa pasó por cinco versiones antes de que el entrenamiento empezara en serio.

| Versión | Paga | Cómo se rompió |
| --- | --- | --- |
| 1 | Avance menos un costo por paso | El costo no cambia nada: todos los episodios duran lo mismo |
| 2 | Avance en cualquier lado | Acelerador a fondo en línea recta: 222 m, 133 de ellos alejándose por el pasto |
| 3 | Avance solo sobre el asfalto | Adelante por el asfalto, atrás por el pasto, y de nuevo |
| 4 | Solo terreno nuevo sobre el asfalto | No se rompió, pero depende de un registro que el auto no puede observar |
| 5 | Avance con signo menos una penalidad por cada paso en el pasto | La que se usó |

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

## Cómo se evaluó

- Cada fantasma es la corrida **mediana** de cinco semillas de su método en el **último** checkpoint, nunca la mejor semilla ni el mejor checkpoint de una corrida. Elegir el checkpoint con la misma vuelta que se juzga sería seleccionar sobre el test.
- Cinco semillas dan rangos, no intervalos de confianza. La evaluación es una sola vuelta determinística desde una largada detenida, así que no mide cómo se las arregla una política en otras situaciones.
- Hubo dos rondas oficiales. La estrategia evolutiva se volvió a ajustar después de ver sus primeras semillas oficiales, así que esas semillas ya no servían para probarla, y la segunda ronda usó semillas nuevas para todos los métodos. Para los cuatro métodos que funcionan, la segunda ronda repite la primera: PPO 28,12 s contra 27,92 s, DQN 31,12 s contra 30,69 s, Q-learning 43,91 s contra 49,46 s.
- El protocolo de ajuste se enmendó dos veces mientras corría, las dos con resultados a la vista y las dos por escrito antes de las corridas a las que afectaba. Los resultados publicados son sobre semillas que el ajuste nunca vio. Nada de esto afirma que las configuraciones adoptadas sean las mejores.
- DQN y PPO se contrastaron con una biblioteca de referencia en el mismo entorno. El contraste es laxo: detectaría una implementación que no aprende, y no demuestra equivalencia. Se hizo a 500.000 pasos, no a los 2.000.000 de los resultados, y el de DQN con Double apagado, porque la biblioteca no lo tiene: no cubre al Double DQN publicado.

## Quién escribió qué

El simulador, los métodos y la página los escribieron agentes de IA de programación. Yo definí el alcance y las restricciones, decidí la recompensa y repasé los resultados discutidos uno por uno. No escribí código en este proyecto y todavía no revisé el código.
