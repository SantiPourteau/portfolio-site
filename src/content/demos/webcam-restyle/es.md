## El problema

Cambiarle el estilo a la imagen de una webcam dentro del navegador de quien visita la página, con una red lo bastante chica como para bajarla y correrla ahí. Los modelos grandes de imágenes pueden redibujar una foto en un estilo, pero son demasiado pesados para una página web. El camino es destilar: un modelo grande trabaja fuera de línea como maestro, y una red chica, el alumno, aprende a copiar sus dibujos.

El modelo actual me parece flojo; más abajo está el porqué.

## Privacidad

El modelo corre entero en el navegador y la imagen no sale del dispositivo.

## Datos

Solo personas sintéticas: 3.054 retratos generados para entrenar, 92 para validar y 192 apartados para evaluar. No se usaron fotos de personas reales. Para cada uno de los seis estilos se le pasaron al maestro los 3.338 retratos; unos pocos quedaron sin dibujo en plano y en pop art (ver «Fallas conocidas»).

## Maestro y alumno

- **El maestro de neón, mármol, pop art y plano** es un modelo de difusión que corre fuera de línea. No parte de la foto: antes una regla fija la recolorea (noche violeta con bordes magenta y cian en neón, una sola piedra clara en mármol, cuatro tintas planas en pop art, líneas claras sobre azul en plano) y la difusión redibuja esa imagen.
- **El maestro de carbonilla y cartoon** es una regla fija, sin red. Carbonilla pasa la foto a gris, refuerza el contraste local, lleva al papel las zonas lisas y claras, aprieta los contornos y agrega grano y trazos. Cartoon alisa la foto sin borrar los bordes, corta la claridad en niveles, satura el color y traza un contorno oscuro. Los dos empezaron con difusión: en carbonilla daba un retrato gris y liso, y en cartoon casi no cambiaba lo que ya hacía la regla.
- **El alumno.** Una sola red dibuja los seis estilos: 1.941.683 parámetros, un archivo de 7,8 MB y una entrada de 256 por 256 píxeles. Se entrenó desde una inicialización aleatoria durante 150.000 pasos con lotes de 16, lo que llevó 2 h 56 min en una RTX 4070.
- **Qué se le pide al alumno.** Que su dibujo se parezca al del maestro píxel por píxel, a resolución completa, a la mitad y a un cuarto. En carbonilla y mármol se suma un término que pide la textura del maestro sin exigirla en el lugar exacto. Se probó además una segunda red que juzga si un dibujo parece del maestro: ensució los dibujos y no quedó.

En la página también está un alumno más chico, de una etapa anterior, con cuatro estilos y un archivo de 0,6 MB.

## Alumno contra maestro

El punto de comparación es el maestro: qué tan cerca queda el alumno del dibujo que tenía que copiar, en los 92 retratos de validación. L1 es el error medio por píxel (menor es más cerca). La nitidez es relativa a la del maestro (1 es la del maestro).

| Estilo | L1 | Nitidez |
| --- | --- | --- |
| Neón | 0,0625 | 0,69 |
| Mármol | 0,0830 | 0,87 |
| Carbonilla | 0,0455 | 0,74 |
| Cartoon | 0,0304 | 1,02 |
| Pop art | 0,0452 | 0,85 |
| Plano | 0,0397 | 0,86 |

<figure>

![Dos retratos sintéticos de validación y, debajo, seis filas, una por estilo: neón, mármol, carbonilla, cartoon, pop art y plano. En cada fila, para cada retrato, el dibujo del maestro a la izquierda y el del alumno a la derecha.](./figures/compare-current.es.jpg)

<figcaption>

El modelo actual contra su maestro. Son los dos primeros retratos de validación por orden de archivo, sin elegir a mano.

</figcaption>
</figure>

Un error bajo no quiere decir que el estilo se vea bien. Cartoon tiene el error más bajo y es el más flojo a la vista: el alumno copia bien a su maestro, y el maestro es pobre.

El alumno más chico dibuja otros cuatro estilos, así que no se puede comparar con el actual estilo por estilo. Va contra su propio maestro, con los dos primeros retratos de su validación:

<figure>

![Dos retratos sintéticos y, debajo, cuatro filas: boceto a lápiz, anime, pixel art y cómic. En cada fila, para cada retrato, el dibujo del maestro a la izquierda y el del alumno chico a la derecha.](./figures/compare-small.es.jpg)

<figcaption>

El alumno chico contra su maestro, en sus cuatro estilos.

</figcaption>
</figure>

## Qué lo limita

Hay dos techos distintos, y cada estilo choca con uno o con los dos.

- **El alumno no llega al maestro.** Neón es el que más cambia la foto, pero sus líneas son más apagadas y borrosas que las del maestro. Plano también tiene líneas más blandas, y se lee como un neón en otro color. Mármol sale como piedra blanca con relieve pero se lee como yeso, y los ojos y los anteojos siguen siendo los de la foto.
- **El límite es el maestro.** Carbonilla es casi igual a su maestro, y debajo del rayado sigue siendo una foto en blanco y negro. Cartoon es una foto alisada con contorno oscuro. El maestro de mármol es desparejo: a veces cambia la cara.
- **Pop art**, a la vista, queda cerca de su maestro y es el segundo más logrado.

Fallas conocidas:

- El filtro de contenido del modelo de difusión devuelve imágenes en negro por error. En los datos finales dejó a 13 personas sin dibujo de plano y a 4 sin dibujo de pop art.
- Carbonilla (0,0261) y mármol (0,0142) tienen un error entre cuadros con movimiento mayor que el de la propia foto (0,0122). El grano de carbonilla, que es la que más se aleja, puede parpadear; no se comprobó en video.
- En pieles más oscuras, carbonilla carga la cara de negro, igual que su maestro. Esto se vio en el modelo anterior.

## Qué no se midió

- Nada con una cámara real ni con fotos reales. La validación son 92 personas sintéticas, y es la partición con la que se eligió el modelo, así que favorece a lo elegido. La partición de evaluación no se usó con este modelo.
- La velocidad en un navegador. Fuera del navegador, en la CPU de la máquina de entrenamiento, la mediana es de 43,5 ms por cuadro con un hilo y de 23,3 ms con todos. Eso no es latencia de navegador, y acá no se afirma nada sobre teléfonos. La página muestra los cuadros por segundo que mide en el dispositivo de quien la usa.
- Diferencias entre tonos de piel para este modelo.
- Una sola semilla de entrenamiento.
