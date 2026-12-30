---
title: "La teoría detrás del boceto al paisaje"
description: "Cómo una red aprende a llevar ruido hasta un paisaje que sigue un mapa pintado, por qué bastan cuatro pasos después de destilarla, y qué puede y qué no puede afirmarse de sus resultados."
---

**Qué vas a poder explicar después de leer esto.** Por qué generar una imagen no es predecirla. Qué aprende una red con flow matching. Por qué menos pasos de integración dan más error, y qué hace la destilación con eso. Qué controla la escala de guía. Qué miden el KID y un segmentador. Y qué fallas quedaron sin causa establecida. Los resultados están en el relato; acá está el porqué.

Los recuadros "En este proyecto" contienen lo que se eligió y se midió. Fuera de ellos hay solo teoría general, con ejemplos de números inventados para hacer la cuenta a mano.

## Generar no es predecir

### El promedio borroso

Un mismo mapa admite muchas fotos: con el cielo despejado o cubierto, con olas o sin ellas. Una red que debe dar **una** respuesta, y paga el error cuadrático, contesta el promedio de todas.

Ejemplo: para un píxel de cielo, la mitad de las fotos vale 0,8 y la otra mitad 0,2. Contestar 0,5 cuesta $0{,}3^2 = 0{,}09$ de promedio. Contestar 0,8 cuesta $(0 + 0{,}6^2)/2 = 0{,}18$. Conviene 0,5, un gris que no está en ninguna foto.

En general, el mínimo del error cuadrático es la **media condicional** $\mathbb{E}[x \mid c]$, con $x$ la imagen y $c$ el mapa. Isola et al. (2017) explican así la borrosidad de estas regresiones.

Un **modelo generativo** cambia la pregunta: en vez de una respuesta, aprende a **muestrear** de $p(x \mid c)$. Cada sorteo debe parecer una foto posible, y dos sorteos pueden ser distintos.

### El vecino que siempre parece real

Otra salida es devolver la foto del archivo cuyo mapa más se parece. Siempre es una foto, así que gana en realismo. Pero si el mapa pide una laguna a la izquierda y el archivo solo la tiene a la derecha, devuelve otra cosa. No compone.

<aside class="project-note">

**En este proyecto**

Las dos ideas son líneas de base. La **regresión** usa la misma U-Net con ruido cero, tiempo cero y pérdida cuadrática. El **vecino más cercano** busca la foto de entrenamiento, o su espejo, que coincide en más píxeles con el mapa. En la primera ronda, a 64 px, la regresión dio el peor realismo y el vecino el mejor (números en el relato). La comparación no se repitió con el modelo publicado. La regresión se cortó en el paso 4.433, con la pérdida de validación plana desde el 2.000.

</aside>

<!-- fuente: src/sketch2landscape/image/regress.py:1-9 / src/sketch2landscape/eval/retrieval.py:27-51 / DECISIONS.md S-011, S-013 / REPORT.md:340-360, 2592-2640 -->

## Flow matching

### Un camino entre el ruido y el dato

Se toma un punto de ruido y un punto de dato, y se los une con una recta. Quien la recorre a ritmo parejo tiene siempre la misma velocidad: llegada menos salida.

Ejemplo en dos dimensiones: el ruido es $(-1, 2)$ y el dato, $(3, 0)$. La velocidad es $(4, -2)$. En $t = 0{,}25$ se está en $(0;\ 1{,}5)$ y en $t = 0{,}5$, en $(1, 1)$.

Con $t = 0$ en el ruido $x_0$ y $t = 1$ en el dato $x_1$:

$$x_t = (1-t)\,x_0 + t\,x_1, \qquad \frac{d x_t}{dt} = x_1 - x_0$$

Una imagen es lo mismo con más coordenadas.

<figure>

![Plano con dos caminos rectos de ruido a dato. El par A va de (−1, 2) a (3, 0) con velocidad (4, −2); el par B va de (−1, 0) a (3, 2) con velocidad (4, 2). Se cruzan en (1, 1), en t = 0,5, y ahí una flecha destacada marca la velocidad media, (4, 0): lo que aprende la red.](./theory-figures/path.es.svg)

<figcaption>

Cada par recorre su recta a velocidad constante. En el cruce, la red no sabe de qué par se trata y contesta el promedio.

</figcaption>

</figure>

### Por qué la red aprende un promedio, y por qué está bien

Al generar no hay dato de llegada: solo se sabe dónde se está y qué hora es. La red $v_\theta(x, t, c)$ debe contestar una velocidad con eso.

Ejemplo: otro par va de $(-1, 0)$ a $(3, 2)$, con velocidad $(4, 2)$. También pasa por $(1, 1)$ en $t = 0{,}5$. En ese punto la red ve dos respuestas, $(4, -2)$ y $(4, 2)$. La que minimiza el error cuadrático es la media, $(4, 0)$.

La pérdida compara la predicción con la velocidad de cada par sorteado:

$$\mathcal{L}(\theta) = \mathbb{E}_{t,\,x_0,\,x_1}\,\lVert v_\theta(x_t, t, c) - (x_1 - x_0)\rVert^2$$

Su mínimo es la velocidad media condicional:

$$v^*(x, t, c) = \mathbb{E}\,[\,x_1 - x_0 \mid x_t = x,\ c\,]$$

Acá promediar no arruina la imagen. Se promedian **velocidades en un punto y un instante**, no respuestas finales. Seguir ese campo desde el ruido produce la misma distribución que los caminos originales en cada $t$ (Lipman et al., 2023; Liu et al., 2023). Albergo y Vanden-Eijnden (2023) llegaron a una construcción equivalente.

Dos consecuencias. La pérdida no baja a cero ni con una red perfecta: en el ejemplo, contestar $(4, 0)$ deja un error de 4 en cada par. Y las trayectorias aprendidas pueden ser **curvas**, aunque cada par sea recto, porque la media cambia en el camino.

### Relación con la difusión

La difusión agrega ruido por etapas y aprende a deshacerlo; su generación clásica también sortea azar en cada paso (Ho et al., 2020). Song et al. (2021) mostraron que a ese proceso le corresponde una ecuación determinista con las mismas distribuciones intermedias. Los caminos de difusión son casos particulares de la familia de flow matching; el recto es otro (Lipman et al., 2023).

<aside class="project-note">

**En este proyecto**

Se usa el camino recto, con esa convención, y error cuadrático sobre la velocidad. Al entrenar con fotos, la pérdida se anula donde la foto tiene un objeto y el mapa mostrado dice paisaje. Así no se enseña a pintar una vaca bajo la etiqueta "pasto". Los documentos no registran una comparación con difusión ni con redes adversarias.

</aside>

<!-- fuente: src/sketch2landscape/flow/matching.py:27-34,55-84 / src/sketch2landscape/image/conditioning.py:199-208 / DECISIONS.md S-006, S-007 / hoja de hechos, 12.5 -->

### Qué instantes se practican

En cada ejemplo se sortea un $t$. Sortearlo parejo no es la única opción. En $t = 0$ la mejor respuesta es simple: la media de los datos menos el ruido. En el medio es más difícil. El muestreo **logit-normal**, $t = \operatorname{sigmoide}(z)$ con $z \sim \mathcal{N}(0,1)$, practica más el medio (Esser et al., 2024).

La cuenta: con sorteo uniforme, el 50 % de los $t$ cae entre 0,25 y 0,75; con logit-normal, el 73 %. Por debajo de 0,03 cae el 3 % contra el 0,025 %. Los extremos casi no se practican.

<aside class="project-note">

**En este proyecto**

El modelo base y el maestro usaron logit-normal; el estudiante, uniforme. El motivo fue un síntoma de la primera ronda. En teoría, un paso único desde $t = 0$ equivale a la regresión, pero dio peor: acierto 0,565 contra 0,757. Un revisor midió que el error se concentra en $t = 0$ y desaparece hacia 0,03. Eso apoya la hipótesis del sorteo, **sin probarla**: no se reentrenó con tiempos uniformes.

</aside>

<!-- fuente: src/sketch2landscape/flow/matching.py:37-52 / src/sketch2landscape/image/train.py:82 / src/sketch2landscape/image/reflow_train.py:169 / DECISIONS.md S-013, S-014 / REPORT.md:2598-2602 -->

## Generar es resolver una ecuación

Con el campo aprendido, generar es sortear un ruido y dejarse llevar: resolver $dx/dt = v_\theta(x, t, c)$ de 0 a 1. El **método de Euler** mira la velocidad, avanza un tramo recto y vuelve a mirar:

$$x_{t+h} = x_t + h\, v_\theta(x_t, t, c)$$

Ejemplo de una dimensión con solución conocida. Ruido y datos son gaussianas estándar independientes, y la velocidad media es:

$$v(x, t) = \frac{2t - 1}{(1-t)^2 + t^2}\; x$$

La solución exacta desde $x = 2$ baja hasta 1,41 en $t = 0{,}5$ y vuelve a 2. Con cuatro pasos de $h = 0{,}25$:

- $t = 0$: la velocidad es $-2$, y $x = 2 - 0{,}5 = 1{,}5$
- $t = 0{,}25$: la velocidad es $-1{,}2$, y $x = 1{,}5 - 0{,}3 = 1{,}2$
- $t = 0{,}5$: la velocidad es 0, y $x$ sigue en 1,2
- $t = 0{,}75$: la velocidad es $0{,}96$, y $x = 1{,}2 + 0{,}24 = 1{,}44$

Con un paso se llega a 0, con dos a 1, con cuatro a 1,44, con dieciséis a 1,85. Lo correcto es 2.

El caso de un paso es instructivo. Sale siempre 0, la **media de los datos**, sin importar el ruido: la regresión del comienzo. Con pocos pasos, el resultado queda corrido hacia ese promedio.

El error de Euler en cada paso es del orden de $h^2$, y se acumula (Karras et al., 2022). Viene de la curvatura. Si la trayectoria fuera recta y a velocidad constante, un solo paso sería exacto.

**Heun** evalúa la velocidad también al final del tramo y promedia. Es más preciso por paso y cuesta casi el doble.

<figure>

![Gráfico de x según el tiempo t. La curva exacta sale de 2, baja a 1,41 en t = 0,5 y vuelve a 2. Euler termina en 0 con un paso, en 1,44 con cuatro y en 1,85 con dieciséis.](./theory-figures/euler.es.svg)

<figcaption>

Euler avanza en tramos rectos y se aparta donde la curva dobla. Con más pasos se acerca a 2; con uno solo cae en la media de los datos.

</figcaption>

</figure>

<aside class="project-note">

**En este proyecto**

La figura interactiva de la página es un caso de juguete: una red chica que lleva puntos de ruido a un dibujo en dos dimensiones. Su distancia al dibujo (Wasserstein en rebanadas; menos es mejor) fue 1,016, 0,459, 0,238, 0,122 y 0,045 con 1, 2, 4, 8 y 32 pasos. Dos muestras del propio dibujo distan 0,0195. Vale para ese ejemplo, no para las imágenes.

En el modelo de imágenes anterior al publicado, pasar de 8 a 64 pasos casi duplicó el detalle medido: de 0,080 a 0,153. Heun se descartó sin una comparación válida: su primera versión evaluaba en $t = 1$, donde el objetivo es degenerado.

</aside>

<!-- fuente: REPORT.md:216-223 (juguete), 1964-1972 (detalle), 2592-2597 (Heun) / web/models/toy2d.json / DECISIONS.md S-014, S-056 / el detalle sale de un guion no versionado -->

## Cómo se le dice qué pintar

### El mapa como canales

El mapa entra como una pila de láminas, una por clase, con 1 donde está la clase y 0 donde no. Es la codificación ***one-hot***: con tres clases, una celda de agua es $(0, 1, 0)$. Un número por clase diría que la 2 está entre la 1 y la 3, y eso no significa nada.

La forma más directa de usarlo es **concatenar** esas láminas a la imagen ruidosa. No es la única. Park et al. (2019) sostienen que, en las redes habituales, las capas de normalización tienden a borrar la información del mapa, y proponen reinyectarlo en ellas (SPADE). Rombach et al. (2022) usan concatenación o atención cruzada, según el tipo de condición.

<aside class="project-note">

**En este proyecto**

La condición tiene 12 canales y entra solo por la primera convolución. Ocho son el mapa: siete pinceles más "otro". Cuatro son la **pista de color**: una máscara de dónde hay color y sus valores rojo, verde y azul. Con fotos, la pista es el color medio de cada clase en esa foto. Al generar sale de una paleta fija. El mapa, de 64 × 64, se amplía por vecino más cercano a 128.

SPADE y atención cruzada **no se probaron**, y los documentos no explican por qué se concatenó.

</aside>

<!-- fuente: src/sketch2landscape/image/model.py:23-27,149-151,292-306 / src/sketch2landscape/image/conditioning.py:171-188 / DECISIONS.md S-047 / hoja de hechos, 2 y 12.4 -->

### Guía sin clasificador

Una red condicionada puede seguir el mapa con desgano. La **guía sin clasificador** compara dos respuestas de la misma red, con mapa y sin mapa, y exagera la diferencia (Ho y Salimans, 2022).

Ejemplo: para un canal de un píxel, la velocidad sin mapa es 0,2 y con mapa 0,5. Con escala 2,5, la guiada es $0{,}2 + 2{,}5 \cdot 0{,}3 = 0{,}95$. La fórmula es:

$$v_w = v_{\text{sin}} + w\,(v_{\text{con}} - v_{\text{sin}})$$

Con $w = 1$ queda el modelo condicionado. Con $w > 1$ se extrapola. Hay dos costos: cada paso pide dos evaluaciones, y se cambia variedad por fidelidad a la condición. Si $x = 0{,}3$ en $t = 0{,}5$, seguir esa velocidad hasta el final da 0,775. Con $w = 6$ la velocidad es 2 y el final, 1,3: fuera del rango $[-1, 1]$. Al recortarlo queda un color saturado. Ho y Salimans observan esa saturación con guía fuerte.

Para que la red sepa contestar sin mapa, durante el entrenamiento se le borra la condición en una fracción de los ejemplos.

El efecto depende del instante. Kynkäänniemi et al. (2024) encuentran que la guía perjudica al principio, sirve en el medio y casi no hace falta al final.

<aside class="project-note">

**En este proyecto**

Con fotos, la condición completa se borra en el 10 % de los ejemplos; en el maestro, además, la pista sola en el 20 %. Esas tasas no se compararon con otras. El maestro genera con $w = 2{,}5$; el estudiante publicado corre con $w = 1$, sin guía. En el maestro, escalas 4 y 6 salieron peor para dos jueces de IA: altas luces quemadas y contornos oscuros.

En 24 bocetos, lo quemado se fijó en los primeros pasos y el respeto del mapa se acumuló entre $t = 0{,}1$ y $0{,}6$. Coincide con la idea del intervalo; esa relación con el trabajo citado es lectura de esta página. Se destiló otro estudiante con guía por intervalo, cuatro jueces lo vieron igual y no se publicó.

</aside>

<!-- fuente: src/sketch2landscape/flow/sampling.py:63-82 / src/sketch2landscape/image/train.py:80-81 / web/models/landscape.json (sampling, lineage) / DECISIONS.md S-061, S-062, S-063 -->

## La red

### U-Net, parches y tiempo

Para pintar bien hacen falta dos miradas: una de lejos, que ubica el horizonte, y otra de cerca, que cuida el borde. Una **U-Net** baja la resolución por etapas, vuelve a subirla y conecta cada nivel de bajada con su par de subida, para no perder el detalle (Ronneberger et al., 2015).

Antes conviene achicar la grilla sin tirar datos. Con **parches** de 2 × 2, cuatro píxeles vecinos pasan a ser cuatro grupos de canales de una celda. Una entrada de $128 \times 128 \times 15$ queda en $64 \times 64 \times 60$: los mismos 245.760 números, con la cuarta parte de las posiciones. Partir la imagen en parches es también la entrada de los transformers de visión (Dosovitskiy et al., 2021).

La red debe saber la hora: en $t = 0{,}1$ casi todo es ruido y en $0{,}9$ falta retocar. El tiempo se codifica con senos y cosenos de varias frecuencias. Ese vector produce, en cada bloque, una escala y un desplazamiento de los canales, una forma de condicionar que Perez et al. (2018) llaman FiLM.

### Atención

Una convolución de 3 × 3 mira a sus vecinos. Para que el cielo de la izquierda sepa del de la derecha hacen falta muchas capas. En la **autoatención**, cada posición consulta a todas y arma un promedio ponderado:

$$\operatorname{Att}(Q, K, V) = \operatorname{softmax}\!\Big(\frac{Q K^\top}{\sqrt{d}}\Big)\, V$$

Ejemplo: una celda puntúa a otras dos con 2 y 0. La *softmax* los vuelve 0,88 y 0,12. Si guardan los valores 1 y −1, la celda recibe 0,76.

El costo crece con el cuadrado de las posiciones (Vaswani et al., 2017). Una grilla de 16 × 16 tiene 65.536 pares; una de 64 × 64, casi 17 millones. Por eso suele ponerse en los niveles chicos.

<figure>

![Esquema de la red en forma de U. La imagen ruidosa, de 3 canales, y la condición, de 12, se concatenan y pasan a parches de 2 × 2. Siguen niveles de 64, 32, 16 y 8 px, con 48, 96, 128 y 160 canales, y la subida hasta la velocidad de 128 × 128 × 3. Hay conexiones laterales en 64, 32 y 16 px, y atención en 16 y 8 px. El tiempo llega a los bloques de todos los niveles como escala y desplazamiento.](./theory-figures/unet.es.svg)

<figcaption>

El mapa entra una sola vez, al principio; el tiempo entra en todos los bloques. Los niveles con atención están resaltados.

</figcaption>

</figure>

<aside class="project-note">

**En este proyecto**

La red publicada usa parches de 2 × 2, canales 48, 96, 128 y 160, dos bloques por nivel y atención en los dos niveles más chicos: 5.790.892 parámetros. En pilotos cortos, el parche pesó más que el tamaño. Con parches de 4, una red seis veces mayor bajó la pérdida de 0,181 a 0,178. Con parches de 2 y casi los mismos parámetros, a 0,146. Es pérdida de validación, que después no predijo bien lo que se veía. No hay ablación de la atención.

Trabaja sobre **píxeles**. La alternativa es un espacio latente: comprimir con un autoencoder y generar ahí (Rombach et al., 2022). Se descartó a 64 px para no entrenar, validar y publicar otro modelo; uno de terceros estaba prohibido por las reglas del proyecto. A 128 px se siguió igual, sin comparación.

</aside>

<!-- fuente: README.md:88-90 / src/sketch2landscape/image/model.py:162-200,227-274 / web/models/landscape.json / REPORT.md:865-885 / DECISIONS.md S-003, S-037, S-038, S-064 -->

## Destilar: de muchos pasos a cuatro

### Enderezar las trayectorias

Si los pares se arman al azar, las rectas se cruzan y la red aprende curvas. **Reflow** arma los pares de otra manera: toma un ruido, deja que el modelo ya entrenado lo lleve hasta una imagen, y guarda ese ruido **con esa imagen**. Después repite el entrenamiento con esos pares (Liu et al., 2023).

En el ejemplo de Euler, el ruido 2 termina en 2. El par nuevo es $(2, 2)$: su recta es horizontal, la velocidad es 0 y un paso alcanza.

La teoría garantiza, con ajuste perfecto, que cada vuelta no aumenta el costo de transporte y que repetirla endereza los caminos (Liu et al., 2023). No garantiza rectas perfectas en una vuelta, y el alumno hereda los errores del maestro. Otra familia, la **destilación progresiva**, entrena alumnos que hacen en un paso lo que el maestro en dos, y repite (Salimans y Ho, 2022).

### Destilar también la guía

Un maestro guiado evalúa dos veces por paso. Pero su resultado es una imagen, y nada en ella dice cuántas evaluaciones costó. Un alumno que aprende de esos resultados incorpora la guía y evalúa una vez. Meng et al. (2023) lo hacen en dos etapas: primero igualan la salida guiada y después reducen los pasos. A cambio, si la escala fue única, ya no se puede ajustar.

<figure>

![Cadena de cuatro etapas: modelo base, maestro, 40.000 pares de ruido e imagen, y estudiante. Una flecha punteada lleva los pesos iniciales del maestro al estudiante. Unas barras comparan las evaluaciones de la red por imagen: 128 del maestro al fabricar los pares, 16 del maestro como corría en la página y 4 del estudiante.](./theory-figures/distill.es.svg)

<figcaption>

El estudiante imita imágenes que costaron 128 evaluaciones, no las de 16 que el maestro daba en la página.

</figcaption>

</figure>

<aside class="project-note">

**En este proyecto**

Los documentos hablan de "reflow" y hacen las dos cosas a la vez. El maestro generó 40.000 pares con 64 pasos y guía 2,5: **128 evaluaciones por imagen**, 5,12 millones en total, en 71 minutos de GPU. El estudiante parte de los pesos del maestro y entrena sin píxeles de fotos. Usa 4 evaluaciones; el maestro, en la página, 16. El ahorro se pagó antes.

En 24 bocetos, el estudiante conserva casi todo el detalle del maestro de 64 pasos (0,144 contra 0,153), y con 2, 4, 8 o 16 pasos casi no cambia. Eso es compatible con trayectorias casi rectas, pero **su rectitud no se midió**. La medición que existe, un desvío que bajó de 0,0238 a 0,0015, es de un estudiante de 64 px de la primera ronda.

En esos bocetos se perdió respeto del mapa: 2,2 ± 1,1 puntos de acierto menos que el modelo anterior. El maestro con 64 pasos también baja, así que no todo viene de destilar. En 500 mapas degradados, en cambio, el estudiante acierta más. El criterio de publicación no miraba esa medida.

</aside>

<!-- fuente: web/models/landscape.json (lineage) / README.md:97-107 / REPORT.md:1922-1932,1964-1980,2010-2028 / REPORT.md:296-298 (rectitud, 64 px) / DECISIONS.md S-056, S-058, S-060 / 5,12 millones: derivado, 40.000 x 128 -->

## Datos y etiquetas

### De dónde sale un mapa

Hace falta una clase por píxel. La **segmentación panóptica** etiqueta materia sin forma propia, como cielo o pasto, y objetos contables, como personas (Kirillov et al., 2019). COCO es un conjunto de fotos anotadas de escenas cotidianas (Lin et al., 2014). Open Images es mucho mayor (Kuznetsova et al., 2020), y donde un conjunto no trae el mapa que se necesita, puede hacerlo un segmentador como DETR, un detector basado en transformers que se extiende a la tarea panóptica (Carion et al., 2020).

Etiquetar con otro modelo es barato y hereda sus errores. Si confunde un estanque con arena, el generador aprende arena que parece agua.

<figure>

![Diagrama de las etiquetas. COCO 2017 aporta 5.245 fotos con anotaciones panópticas y Open Images, 37.746 etiquetadas por DETR sin conexión. Las 42.991 pasan a siete clases más otro, en mapas de 64 × 64. El 25 % queda limpio y el 75 % se degrada. En el ejemplo, un río angosto desaparece al degradar el mapa y una laguna se conserva.](./theory-figures/labels.es.svg)

<figcaption>

Las etiquetas tienen dos orígenes: anotaciones de COCO y mapas hechos por DETR. La degradación puede borrar lo angosto; los dos mapas son un ejemplo inventado.

</figcaption>

</figure>

<aside class="project-note">

**En este proyecto**

Son 42.991 fotos: 5.245 de COCO, con sus anotaciones panópticas, y 37.746 de Open Images, etiquetadas sin conexión por `facebook/detr-resnet-50-panoptic`. Las categorías se agrupan en siete clases; "agua" junta mar, río y otras aguas. En 230 fotos de COCO que DETR no había visto, acertó el 86,3 % de los píxeles. **Sobre Open Images su calidad no está medida.**

Todo lo demás es "otro", incluidas las personas. Hay alguna en cerca de dos tercios del conjunto base de COCO; en el resto no se midió. La clase no tiene pincel.

Un cuarto de los mapas se entrena limpio. El resto se degrada con intensidad al azar, para parecerse a un boceto: se rellena "otro" (no siempre), se deforman los contornos y se redondean. No se comparó con dibujos de personas.

</aside>

<!-- fuente: src/sketch2landscape/classes.py:24-38 / src/sketch2landscape/data/labeler.py:1-36 / src/sketch2landscape/data/degrade.py:1-43,116-149 / data_manifest/README.md / REPORT.md:2788-2796,2896-2903 / DECISIONS.md S-007, S-026 -->

### Dos piezas del entrenamiento

- **AdamW** es Adam con el decaimiento de pesos aplicado aparte del gradiente (Loshchilov y Hutter, 2019).
- **EMA** es un promedio móvil de los pesos, $\bar\theta \leftarrow \beta\bar\theta + (1-\beta)\theta$, que suaviza las últimas oscilaciones. Con $\beta = 0{,}9999$ la memoria es de unos 10.000 pasos.

<aside class="project-note">

**En este proyecto**

Todas las etapas usan AdamW con decaimiento 0,01 y lotes de 32. El EMA es 0,9999 en el modelo base y el maestro, y 0,999 en el estudiante. Se publican los pesos promediados. No hay ablación de ninguno de los dos.

</aside>

<!-- fuente: src/sketch2landscape/image/train.py:60-87,210-240 / README.md:91-107 / web/models/landscape.json (weights) -->

## Cómo se evalúa

### Realismo: KID

No hay una imagen correcta con la que comparar. Se comparan **conjuntos**: las generadas contra fotos reales, en el espacio de características de Inception, una red entrenada para clasificar (Szegedy et al., 2016).

**FID** ajusta una gaussiana a cada conjunto y mide la distancia entre ambas (Heusel et al., 2017). Con pocas muestras su estimación está sesgada. **KID** compara similitudes entre pares con un núcleo $k$ y tiene un estimador sin sesgo (Bińkowski et al., 2018):

$$\operatorname{KID} = \mathbb{E}[k(x, x')] + \mathbb{E}[k(y, y')] - 2\,\mathbb{E}[k(x, y)], \qquad k(a, b) = \Big(\frac{a^\top b}{d} + 1\Big)^3$$

Ejemplo con una sola característica ($d = 1$). Si las fotos dan 0 y 0, y las generadas 1 y 1, es $1 + 8 - 2 \cdot 1 = 7$. Si los dos grupos dan 0 y 1, es $1 + 1 - 2 \cdot 2{,}75 = -3{,}5$. Un valor negativo no es un error: el estimador acierta en promedio y puede caer debajo de cero.

### Respeto del mapa: un segmentador

Otra red lee la imagen generada y dice qué clase ve en cada píxel. Ejemplo: el mapa pide agua, agua, cielo, cielo, y se lee agua, cielo, cielo, cielo. El acierto es 3/4. El **IoU** (intersección sobre unión) es 1/2 para el agua y 2/3 para el cielo; su media, el mIoU, es 0,58.

El lector también se equivoca. Lo que acierta sobre fotos reales es una referencia, no un máximo: una imagen generada puede ser más fácil de leer.

<aside class="project-note">

**En este proyecto**

Con 500 imágenes, fotos reales contra fotos reales dan FID 63,4 en vez de 0, y KID ×1000 de −0,07 ± 0,18. Por eso el KID es la métrica principal. Se genera a 128 px y se mide a 64, así que no ve toda la textura. La Inception es la de `pytorch-fid` y solo se usa para medir.

El segmentador es una U-Net chica entrenada en el proyecto con fotos de COCO. Su "techo", 0,799 de acierto, es sobre fotos reales con mapas limpios. **Para bocetos no existe un techo medido**: no hay fotos que les correspondan.

Los **jueces de IA** son modelos que comparan hojas de imágenes a ciegas. Sus límites son serios. Dos miraron el mismo par de variantes y dieron veredictos opuestos. Un "claramente mejor" bajó a "algo mejor" al repetirlo con otros dos. Y en los juicios que apoyan al publicado, este ocupó siempre la primera columna.

</aside>

<!-- fuente: REPORT.md:311-325,897-899,1622-1625,2047-2077,2354-2356,2766 / src/sketch2landscape/eval/metrics.py:48-57,91-123 / src/sketch2landscape/eval/segmenter.py / DECISIONS.md S-011, S-040, S-056, S-062 -->

### Memorización

Un modelo generativo puede devolver fotos de su entrenamiento; Carlini et al. (2023) extrajeron más de mil de modelos de difusión. Un control posible compara mapas de fotos **vistas** y **no vistas**: si copia, sus imágenes caerán más seguido junto a la foto propia en las vistas.

Ejemplo: ocurre en 6 de 100 vistas y en 5 de 100 no vistas. La diferencia es 1 punto, con un error estándar de 3,2. No se detecta nada, pero tampoco se descarta una diferencia de varios puntos.

<aside class="project-note">

**En este proyecto**

El control usó 9.291 mapas, seis semillas y cuatro condiciones escritas antes. El estudiante las cumplió, y no aparecieron copias en las hojas revisadas. Eso **no prueba que no memorice**. La comparación con su maestro tuvo cerca de la mitad de la sensibilidad de controles previos. "Visto" es difuso: el estudiante no entrenó con fotos, pero su maestro sí. Y quedó una observación sin cerrar en mapas con nieve.

</aside>

<!-- fuente: REPORT.md:2079-2161 / DECISIONS.md S-053, S-058, S-059, S-060 -->

## Muestreo en el navegador

Resolver la ecuación en la máquina del visitante exige un motor de redes. **ONNX Runtime Web** ejecuta modelos desde JavaScript y, en CPU, usa WebAssembly. Solo reparte el trabajo en varios hilos si la página está aislada de otros orígenes (documentación oficial).

Con Euler no hay azar después del comienzo. El mismo ruido, el mismo mapa y el mismo modelo dan la misma imagen, salvo redondeo. Cambiar solo el mapa muestra su efecto; cambiar solo el ruido, otra muestra de la misma condición.

La ampliación **bicúbica** calcula cada píxel nuevo con sus vecinos y un núcleo cúbico (Keys, 1981). La **máscara de enfoque** suma la diferencia con una copia borrosa: si el píxel vale 0,6 y su copia borrosa 0,5, queda en 0,7. Marca bordes; no agrega información.

<aside class="project-note">

**En este proyecto**

La página da cuatro pasos de Euler, en $t = 0$, 0,25, 0,5 y 0,75. La semilla fija el ruido: "El mismo" la conserva y "Nuevo" sortea otra. En el sitio corre con un hilo, sin WebGPU. Amplía al doble y enfoca solo lo que se dibuja.

El cálculo tardó de 0,69 a 0,95 s por imagen en cinco corridas, con un perfil de teléfono **emulado en una PC** compartida con otros trabajos. Se emulan pantalla y tacto, no el procesador. No es un benchmark ni una prueba en un teléfono.

</aside>

<!-- fuente: web/js/sampler.js:36-58 / web/js/random.js / web/js/demo.js:9,23-25,128-129,160 / web/js/enlarge.js:10-45 / web/js/runtime.js:8-20 / portfolio-site/public/_headers:21-24 / REPORT.md:2237-2254 / que no se frena la CPU: hoja de hechos, 6 -->

## Lo que falló, visto desde la teoría

La teoría ofrece candidatos. Establecer una causa exige cambiar una cosa y medir.

<aside class="project-note">

**En este proyecto**

- **Cascadas, ríos y objetos chicos.** Una cascada sale como banda celeste, un río como cinta. Hay tres hipótesis escritas: esas formas faltan en los datos, "agua" mezcla cosas distintas, o un boceto se aleja de un mapa real. Hay una pista: con degradación máxima, los mapas tienen 2,9 regiones en promedio; los bocetos, 6,3. El redondeo elimina lo chico y angosto. **Causa no establecida.**
- **256 px.** Dio textura más fina y escenas menos coherentes. Fue un piloto con menos pasos y menos fotos: no separa la resolución del entrenamiento corto.
- **Red más grande.** Con cuatro veces los parámetros bajó la pérdida, sin un cambio que un visitante notara. La pérdida tiene un piso que no es cero, así que su valor no dice cuánto falta.
- **Más fotos.** En Open Images, la pérdida no distingue fotos vistas de no vistas (−0,5 ± 3,1 %). No hay señal de sobreajuste, así que sumar fotos parecidas no parece la palanca. En COCO el resultado es ambiguo (+6,8 ± 3,0 %).
- **Color.** La pista fue el cambio más visible para los jueces, pero midió peor en KID. La lectura documentada: una paleta fija pinta siempre el mismo día, y las fotos reales no.

</aside>

<!-- fuente: DECISIONS.md S-042, S-047, S-048, S-060, S-061, S-062, S-064 / REPORT.md:1119-1128,1257-1313,1342-1358 -->

## Lo que este proyecto no puede respaldar

<aside class="project-note">

**En este proyecto**

Preguntas que quedan sin respuesta medida:

- **Qué componente ayuda.** No hay ablaciones de atención, EMA, máscara de pérdida, sorteo de $t$ ni tasas de borrado.
- **Otras formulaciones.** No se compararon difusión, SPADE, atención cruzada ni espacio latente.
- **Rectitud del modelo publicado.** Solo se midió en uno anterior, de 64 px.
- **Variación entre entrenamientos.** El publicado tiene uno solo, y una sola semilla en los 500 mapas.
- **Uso real.** No hay evaluación con mapas dibujados por personas, ni pruebas en un teléfono, Safari o Firefox.
- **Reproducción.** Los números los midieron agentes; ninguna persona los repitió. El "detalle" sale de un guion no versionado.

</aside>

<!-- fuente: hoja de hechos, sección 12 / REPORT.md:2666-2697 / PROVENANCE.md:56-57 -->

## Referencias

- Albergo, M. S. y Vanden-Eijnden, E. (2023). *Building Normalizing Flows with Stochastic Interpolants*. ICLR 2023. [arXiv:2209.15571](https://arxiv.org/abs/2209.15571)
- Bińkowski, M., Sutherland, D. J., Arbel, M. y Gretton, A. (2018). *Demystifying MMD GANs*. ICLR 2018. [arXiv:1801.01401](https://arxiv.org/abs/1801.01401)
- Carion, N., Massa, F., Synnaeve, G., Usunier, N., Kirillov, A. y Zagoruyko, S. (2020). *End-to-End Object Detection with Transformers*. ECCV 2020, 213-229. [arXiv:2005.12872](https://arxiv.org/abs/2005.12872)
- Carlini, N. et al. (2023). *Extracting Training Data from Diffusion Models*. USENIX Security 2023, 5253-5270. [arXiv:2301.13188](https://arxiv.org/abs/2301.13188)
- Dosovitskiy, A. et al. (2021). *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale*. ICLR 2021. [arXiv:2010.11929](https://arxiv.org/abs/2010.11929)
- Esser, P. et al. (2024). *Scaling Rectified Flow Transformers for High-Resolution Image Synthesis*. ICML 2024, PMLR 235, 12606-12633. [arXiv:2403.03206](https://arxiv.org/abs/2403.03206)
- Heusel, M., Ramsauer, H., Unterthiner, T., Nessler, B. y Hochreiter, S. (2017). *GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium*. NIPS 2017. [arXiv:1706.08500](https://arxiv.org/abs/1706.08500)
- Ho, J., Jain, A. y Abbeel, P. (2020). *Denoising Diffusion Probabilistic Models*. NeurIPS 2020, 6840-6851. [arXiv:2006.11239](https://arxiv.org/abs/2006.11239)
- Ho, J. y Salimans, T. (2022). *Classifier-Free Diffusion Guidance*. [arXiv:2207.12598](https://arxiv.org/abs/2207.12598)
- Isola, P., Zhu, J.-Y., Zhou, T. y Efros, A. A. (2017). *Image-to-Image Translation with Conditional Adversarial Networks*. CVPR 2017, 5967-5976. [arXiv:1611.07004](https://arxiv.org/abs/1611.07004)
- Karras, T., Aittala, M., Aila, T. y Laine, S. (2022). *Elucidating the Design Space of Diffusion-Based Generative Models*. NeurIPS 2022. [arXiv:2206.00364](https://arxiv.org/abs/2206.00364)
- Keys, R. G. (1981). *Cubic convolution interpolation for digital image processing*. IEEE Transactions on Acoustics, Speech, and Signal Processing, 29(6), 1153-1160. [doi:10.1109/TASSP.1981.1163711](https://doi.org/10.1109/TASSP.1981.1163711)
- Kirillov, A., He, K., Girshick, R., Rother, C. y Dollár, P. (2019). *Panoptic Segmentation*. CVPR 2019, 9396-9405. [arXiv:1801.00868](https://arxiv.org/abs/1801.00868)
- Kuznetsova, A. et al. (2020). *The Open Images Dataset V4: Unified image classification, object detection, and visual relationship detection at scale*. International Journal of Computer Vision, 128(7), 1956-1981. [arXiv:1811.00982](https://arxiv.org/abs/1811.00982)
- Kynkäänniemi, T., Aittala, M., Karras, T., Laine, S., Aila, T. y Lehtinen, J. (2024). *Applying Guidance in a Limited Interval Improves Sample and Distribution Quality in Diffusion Models*. NeurIPS 2024. [arXiv:2404.07724](https://arxiv.org/abs/2404.07724)
- Lin, T.-Y. et al. (2014). *Microsoft COCO: Common Objects in Context*. ECCV 2014, 740-755. [arXiv:1405.0312](https://arxiv.org/abs/1405.0312)
- Lipman, Y., Chen, R. T. Q., Ben-Hamu, H., Nickel, M. y Le, M. (2023). *Flow Matching for Generative Modeling*. ICLR 2023. [arXiv:2210.02747](https://arxiv.org/abs/2210.02747)
- Liu, X., Gong, C. y Liu, Q. (2023). *Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow*. ICLR 2023. [arXiv:2209.03003](https://arxiv.org/abs/2209.03003)
- Loshchilov, I. y Hutter, F. (2019). *Decoupled Weight Decay Regularization*. ICLR 2019. [arXiv:1711.05101](https://arxiv.org/abs/1711.05101)
- Meng, C., Rombach, R., Gao, R., Kingma, D. P., Ermon, S., Ho, J. y Salimans, T. (2023). *On Distillation of Guided Diffusion Models*. CVPR 2023, 14297-14306. [arXiv:2210.03142](https://arxiv.org/abs/2210.03142)
- ONNX Runtime. *Web* y *The 'env' Flags and Session Options*. Documentación oficial, consultada en diciembre de 2026. [Web](https://onnxruntime.ai/docs/tutorials/web/), [opciones](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
- Park, T., Liu, M.-Y., Wang, T.-C. y Zhu, J.-Y. (2019). *Semantic Image Synthesis with Spatially-Adaptive Normalization*. CVPR 2019, 2332-2341. [arXiv:1903.07291](https://arxiv.org/abs/1903.07291)
- Perez, E., Strub, F., de Vries, H., Dumoulin, V. y Courville, A. (2018). *FiLM: Visual Reasoning with a General Conditioning Layer*. AAAI 2018. [arXiv:1709.07871](https://arxiv.org/abs/1709.07871)
- Rombach, R., Blattmann, A., Lorenz, D., Esser, P. y Ommer, B. (2022). *High-Resolution Image Synthesis with Latent Diffusion Models*. CVPR 2022. [arXiv:2112.10752](https://arxiv.org/abs/2112.10752)
- Ronneberger, O., Fischer, P. y Brox, T. (2015). *U-Net: Convolutional Networks for Biomedical Image Segmentation*. MICCAI 2015, 234-241. [arXiv:1505.04597](https://arxiv.org/abs/1505.04597)
- Salimans, T. y Ho, J. (2022). *Progressive Distillation for Fast Sampling of Diffusion Models*. ICLR 2022. [arXiv:2202.00512](https://arxiv.org/abs/2202.00512)
- Song, Y., Sohl-Dickstein, J., Kingma, D. P., Kumar, A., Ermon, S. y Poole, B. (2021). *Score-Based Generative Modeling through Stochastic Differential Equations*. ICLR 2021. [arXiv:2011.13456](https://arxiv.org/abs/2011.13456)
- Szegedy, C., Vanhoucke, V., Ioffe, S., Shlens, J. y Wojna, Z. (2016). *Rethinking the Inception Architecture for Computer Vision*. CVPR 2016, 2818-2826. [arXiv:1512.00567](https://arxiv.org/abs/1512.00567)
- Vaswani, A. et al. (2017). *Attention Is All You Need*. NIPS 2017. [arXiv:1706.03762](https://arxiv.org/abs/1706.03762)
