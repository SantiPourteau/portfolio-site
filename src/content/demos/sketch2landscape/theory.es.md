---
title: "La teoría detrás del boceto al paisaje"
description: "Cómo una red aprende a llevar ruido hasta un paisaje que sigue un mapa pintado, por qué bastan pocos pasos después de destilarla, y cómo se evalúa lo que genera."
---

**Qué vas a poder explicar después de leer esto.** Por qué generar una imagen no es predecirla. Qué aprende una red con flow matching. Por qué menos pasos de integración dan más error, y qué hace la destilación con eso. Qué controla la escala de guía. Y qué miden el KID y un segmentador. Qué se quiso hacer, cómo y con qué límites se cuenta en [el relato](/es/demos/sketch2landscape/#account); acá están además los datos y las cifras de la evaluación.

## Generar no es predecir

### El promedio borroso

Un mismo mapa admite muchas fotos: con el cielo despejado o cubierto, con olas o sin ellas. Una red que debe dar **una** respuesta, y paga el error cuadrático, contesta el promedio de todas.

Ejemplo: para un píxel de cielo, la mitad de las fotos vale 0,8 y la otra mitad 0,2. Contestar 0,5 cuesta $0{,}3^2 = 0{,}09$ de promedio. Contestar 0,8 cuesta $(0 + 0{,}6^2)/2 = 0{,}18$. Conviene 0,5, un gris que no está en ninguna foto.

En general, el mínimo del error cuadrático es la **media condicional** $\mathbb{E}[x \mid c]$, con $x$ la imagen y $c$ el mapa. Isola et al. (2017) explican así la borrosidad de estas regresiones.

Un **modelo generativo** cambia la pregunta: en vez de una respuesta, aprende a **muestrear** de $p(x \mid c)$. Cada sorteo debe parecer una foto posible, y dos sorteos pueden ser distintos.

### El vecino que siempre parece real

Otra salida es devolver la foto del archivo cuyo mapa más se parece. Siempre es una foto, así que gana en realismo. Pero si el mapa pide una laguna a la izquierda y el archivo solo la tiene a la derecha, devuelve otra cosa. No compone. El proyecto usó las dos ideas, la regresión y el vecino, como líneas de base.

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

Dos consecuencias. La pérdida no baja a cero ni con una red perfecta: en el ejemplo, contestar $(4, 0)$ deja un error de 4 en cada par. Por eso su valor no dice cuánto falta mejorar. Y las trayectorias aprendidas pueden ser **curvas**, aunque cada par sea recto, porque la media cambia en el camino.

### Relación con la difusión

La difusión agrega ruido por etapas y aprende a deshacerlo; su generación clásica también sortea azar en cada paso (Ho et al., 2020). Song et al. (2021) mostraron que a ese proceso le corresponde una ecuación determinista con las mismas distribuciones intermedias. Los caminos de difusión son casos particulares de la familia de flow matching; el recto es otro (Lipman et al., 2023). La demo usa el camino recto.

### Qué instantes se practican

En cada ejemplo se sortea un $t$. Sortearlo parejo no es la única opción. En $t = 0$ la mejor respuesta es simple: la media de los datos menos el ruido. En el medio es más difícil. El muestreo **logit-normal**, $t = \operatorname{sigmoide}(z)$ con $z \sim \mathcal{N}(0,1)$, practica más el medio (Esser et al., 2024).

La cuenta: con sorteo uniforme, el 50 % de los $t$ cae entre 0,25 y 0,75; con logit-normal, el 73 %. Por debajo de 0,03 cae el 3 % contra el 0,025 %. Los extremos casi no se practican. La demo usa logit-normal en el modelo que después se destila y sorteo uniforme en el destilado.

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

**Heun** evalúa la velocidad también al final del tramo y promedia. Es más preciso por paso y cuesta casi el doble. De los dos, la demo usa Euler.

<figure>

![Gráfico de x según el tiempo t. La curva exacta sale de 2, baja a 1,41 en t = 0,5 y vuelve a 2. Euler termina en 0 con un paso, en 1,44 con cuatro y en 1,85 con dieciséis.](./theory-figures/euler.es.svg)

<figcaption>

Euler avanza en tramos rectos y se aparta donde la curva dobla. Con más pasos se acerca a 2; con uno solo cae en la media de los datos.

</figcaption>

</figure>

## Cómo se le dice qué pintar

### El mapa como canales

El mapa entra como una pila de láminas, una por clase, con 1 donde está la clase y 0 donde no. Es la codificación ***one-hot***: con tres clases, una celda de agua es $(0, 1, 0)$. Un número por clase diría que la 2 está entre la 1 y la 3, y eso no significa nada.

La forma más directa de usarlo es **concatenar** esas láminas a la imagen ruidosa. No es la única. Park et al. (2019) sostienen que, en las redes habituales, las capas de normalización tienden a borrar la información del mapa, y proponen reinyectarlo en ellas (SPADE). Rombach et al. (2022) usan concatenación o atención cruzada, según el tipo de condición. De estas opciones, la demo usa la concatenación.

### Guía sin clasificador

Una red condicionada puede seguir el mapa con desgano. La **guía sin clasificador** compara dos respuestas de la misma red, con mapa y sin mapa, y exagera la diferencia (Ho y Salimans, 2022).

Ejemplo: para un canal de un píxel, la velocidad sin mapa es 0,2 y con mapa 0,5. Con escala 2,5, la guiada es $0{,}2 + 2{,}5 \cdot 0{,}3 = 0{,}95$. La fórmula es:

$$v_w = v_{\text{sin}} + w\,(v_{\text{con}} - v_{\text{sin}})$$

Con $w = 1$ queda el modelo condicionado. Con $w > 1$ se extrapola. Hay dos costos: cada paso pide dos evaluaciones, y se cambia variedad por fidelidad a la condición. Si $x = 0{,}3$ en $t = 0{,}5$, seguir esa velocidad hasta el final da 0,775. Con $w = 6$ la velocidad es 2 y el final, 1,3: fuera del rango $[-1, 1]$. Al recortarlo queda un color saturado. Ho y Salimans observan esa saturación con guía fuerte.

Para que la red sepa contestar sin mapa, durante el entrenamiento se le borra la condición en una fracción de los ejemplos.

El efecto depende del instante. Kynkäänniemi et al. (2024) encuentran que la guía perjudica al principio, sirve en el medio y casi no hace falta al final. La demo usa la guía para fabricar las imágenes con las que se destila, no al generar en la página.

## La red

### U-Net, parches y tiempo

Para pintar bien hacen falta dos miradas: una de lejos, que ubica el horizonte, y otra de cerca, que cuida el borde. Una **U-Net** baja la resolución por etapas, vuelve a subirla y conecta cada nivel de bajada con su par de subida, para no perder el detalle (Ronneberger et al., 2015).

Antes conviene achicar la grilla sin tirar datos. Con **parches** de 2 × 2, cuatro píxeles vecinos pasan a ser cuatro grupos de canales de una celda. Una entrada de $128 \times 128 \times 15$ queda en $64 \times 64 \times 60$: los mismos 245.760 números, con la cuarta parte de las posiciones. Partir la imagen en parches es también la entrada de los transformers de visión (Dosovitskiy et al., 2021). La demo usa una U-Net con parches.

La red debe saber la hora: en $t = 0{,}1$ casi todo es ruido y en $0{,}9$ falta retocar. El tiempo se codifica con senos y cosenos de varias frecuencias. Ese vector produce, en cada bloque, una escala y un desplazamiento de los canales, una forma de condicionar que Perez et al. (2018) llaman FiLM.

### Atención

Una convolución de 3 × 3 mira a sus vecinos. Para que el cielo de la izquierda sepa del de la derecha hacen falta muchas capas. En la **autoatención**, cada posición consulta a todas y arma un promedio ponderado:

$$\operatorname{Att}(Q, K, V) = \operatorname{softmax}\!\Big(\frac{Q K^\top}{\sqrt{d}}\Big)\, V$$

Ejemplo: una celda puntúa a otras dos con 2 y 0. La *softmax* los vuelve 0,88 y 0,12. Si guardan los valores 1 y −1, la celda recibe 0,76.

El costo crece con el cuadrado de las posiciones (Vaswani et al., 2017). Una grilla de 16 × 16 tiene 65.536 pares; una de 64 × 64, casi 17 millones. Por eso suele ponerse en los niveles chicos. La demo la usa solo ahí.

<figure>

![Esquema de la red en forma de U. La imagen ruidosa, de 3 canales, y la condición, de 12, se concatenan y pasan a parches de 2 × 2. Siguen niveles de 64, 32, 16 y 8 px, con 48, 96, 128 y 160 canales, y la subida hasta la velocidad de 128 × 128 × 3. Hay conexiones laterales en 64, 32 y 16 px, y atención en 16 y 8 px. El tiempo llega a los bloques de todos los niveles como escala y desplazamiento.](./theory-figures/unet.es.svg)

<figcaption>

Configuración de la demo. El mapa entra una sola vez, al principio; el tiempo entra en todos los bloques. Los niveles con atención están resaltados.

</figcaption>

</figure>

## Destilar: de muchos pasos a pocos

### Enderezar las trayectorias

Si los pares se arman al azar, las rectas se cruzan y la red aprende curvas. **Reflow** arma los pares de otra manera: toma un ruido, deja que el modelo ya entrenado lo lleve hasta una imagen, y guarda ese ruido **con esa imagen**. Después repite el entrenamiento con esos pares (Liu et al., 2023).

En el ejemplo de Euler, el ruido 2 termina en 2. El par nuevo es $(2, 2)$: su recta es horizontal, la velocidad es 0 y un paso alcanza.

La teoría garantiza, con ajuste perfecto, que cada vuelta no aumenta el costo de transporte y que repetirla endereza los caminos (Liu et al., 2023). No garantiza rectas perfectas en una vuelta, y el alumno hereda los errores del maestro. Otra familia, la **destilación progresiva**, entrena alumnos que hacen en un paso lo que el maestro en dos, y repite (Salimans y Ho, 2022).

### Destilar también la guía

Un maestro guiado evalúa dos veces por paso. Pero su resultado es una imagen, y nada en ella dice cuántas evaluaciones costó. Un alumno que aprende de esos resultados incorpora la guía y evalúa una vez. Meng et al. (2023) lo hacen en dos etapas: primero igualan la salida guiada y después reducen los pasos. A cambio, si la escala fue única, ya no se puede ajustar. La demo hace las dos cosas a la vez: aplica reflow y destila la guía.

<figure>

![Cadena de cuatro etapas: modelo base, maestro, 40.000 pares de ruido e imagen, y estudiante. Una flecha punteada lleva los pesos iniciales del maestro al estudiante. Unas barras comparan las evaluaciones de la red por imagen: 128 del maestro al fabricar los pares, 16 del maestro como corría en la página y 4 del estudiante.](./theory-figures/distill.es.svg)

<figcaption>

Configuración de la demo. El estudiante imita imágenes que costaron 128 evaluaciones, no las de 16 que el maestro daba en la página.

</figcaption>

</figure>

## Datos y etiquetas

### De dónde sale un mapa

Hace falta una clase por píxel. La **segmentación panóptica** etiqueta materia sin forma propia, como cielo o pasto, y objetos contables, como personas (Kirillov et al., 2019). COCO es un conjunto de fotos anotadas de escenas cotidianas (Lin et al., 2014). Open Images es mucho mayor (Kuznetsova et al., 2020), y donde un conjunto no trae el mapa que se necesita, puede hacerlo un segmentador como DETR, un detector basado en transformers que se extiende a la tarea panóptica (Carion et al., 2020).

Etiquetar con otro modelo es barato y hereda sus errores. Si confunde un estanque con arena, el generador aprende arena que parece agua. La demo usa fotos de COCO con sus anotaciones y fotos de Open Images etiquetadas por DETR.

<figure>

![Diagrama de las etiquetas. COCO 2017 aporta 5.245 fotos con anotaciones panópticas y Open Images, 37.746 etiquetadas por DETR sin conexión. Las 42.991 pasan a siete clases más otro, en mapas de 64 × 64. El 25 % queda limpio y el 75 % se degrada. En el ejemplo, un río angosto desaparece al degradar el mapa y una laguna se conserva.](./theory-figures/labels.es.svg)

<figcaption>

Configuración de la demo. Las etiquetas tienen dos orígenes: anotaciones de COCO y mapas hechos por DETR. La degradación, que busca que el mapa se parezca a un boceto, puede borrar lo angosto; los dos mapas son un ejemplo inventado.

</figcaption>

</figure>

### Las fotos de la demo y sus licencias

La red base y el maestro se entrenaron con 42.991 fotos: 37.746 de Open Images (CC BY 2.0) y 5.245 de COCO 2017 (3.487 CC BY 2.0, 1.700 CC BY-SA 2.0 y 58 sin restricciones de copyright conocidas). En el conjunto base de COCO, cerca de dos tercios de las fotos tienen alguna persona, chica; en el resto no se midió. Entran en una clase «otro», que no tiene pincel.

Los mapas de COCO salen de sus anotaciones; los de Open Images los hizo sin conexión un modelo de terceros, DETR (`facebook/detr-resnet-50-panoptic`, Apache-2.0). Las anotaciones de ambos conjuntos son CC BY 4.0 (COCO Consortium y Google). Los manifiestos de [COCO](/demos/sketch2landscape/credits/coco_landscape_manifest_land60.csv) y de [Open Images](/demos/sketch2landscape/credits/openimages_pc_manifest.csv) listan origen y licencia de las fotos de entrenamiento y de prueba (columna `split`); el de COCO incluye además 191 excluidas, con esa columna vacía.

El estudiante publicado no se ajustó con esas fotos, sino con 40.000 imágenes que el maestro generó a partir de sus mapas y, en el 45,4 % de los casos, también de sus colores medios. Sus pesos se publican bajo CC BY-SA 4.0.

### Dos piezas del entrenamiento

- **AdamW** es Adam con el decaimiento de pesos aplicado aparte del gradiente (Loshchilov y Hutter, 2019).
- **EMA** es un promedio móvil de los pesos, $\bar\theta \leftarrow \beta\bar\theta + (1-\beta)\theta$, que suaviza las últimas oscilaciones. Con $\beta = 0{,}9999$ la memoria es de unos 10.000 pasos.

La demo usa las dos.

## Cómo se evalúa

### Realismo: KID

No hay una imagen correcta con la que comparar. Se comparan **conjuntos**: las generadas contra fotos reales, en el espacio de características de Inception, una red entrenada para clasificar (Szegedy et al., 2016).

**FID** ajusta una gaussiana a cada conjunto y mide la distancia entre ambas (Heusel et al., 2017). Con pocas muestras su estimación está sesgada. **KID** compara similitudes entre pares con un núcleo $k$ y tiene un estimador sin sesgo (Bińkowski et al., 2018):

$$\operatorname{KID} = \mathbb{E}[k(x, x')] + \mathbb{E}[k(y, y')] - 2\,\mathbb{E}[k(x, y)], \qquad k(a, b) = \Big(\frac{a^\top b}{d} + 1\Big)^3$$

Ejemplo con una sola característica ($d = 1$). Si las fotos dan 0 y 0, y las generadas 1 y 1, es $1 + 8 - 2 \cdot 1 = 7$. Si los dos grupos dan 0 y 1, es $1 + 1 - 2 \cdot 2{,}75 = -3{,}5$. Un valor negativo no es un error: el estimador acierta en promedio y puede caer debajo de cero. La demo usa el KID como métrica principal.

### Respeto del mapa: un segmentador

Otra red lee la imagen generada y dice qué clase ve en cada píxel. Ejemplo: el mapa pide agua, agua, cielo, cielo, y se lee agua, cielo, cielo, cielo. El acierto es 3/4. El **IoU** (intersección sobre unión) es 1/2 para el agua y 2/3 para el cielo; su media, el mIoU, es 0,58.

El lector también se equivoca. Lo que acierta sobre fotos reales es una referencia, no un máximo: una imagen generada puede ser más fácil de leer. La demo usa un segmentador para esta medida.

### Memorización

Un modelo generativo puede devolver fotos de su entrenamiento; Carlini et al. (2023) extrajeron más de mil de modelos de difusión. Un control posible compara mapas de fotos **vistas** y **no vistas**: si copia, sus imágenes caerán más seguido junto a la foto propia en las vistas.

Ejemplo: ocurre en 6 de 100 vistas y en 5 de 100 no vistas. La diferencia es 1 punto, con un error estándar de 3,2. No se detecta nada, pero tampoco se descarta una diferencia de varios puntos. El modelo de la demo pasó por un control de este tipo.

### Resultados de la demo

El publicado es el estudiante, de 5,79 millones de parámetros. El KID se da multiplicado por 1000 (menos es mejor) y se calcula con la red Inception del paquete `pytorch-fid` (Apache-2.0). El acierto lo lee un segmentador propio; DETR fue un segundo juez en algunas mediciones. Ninguno de esos modelos de terceros forma parte de lo publicado.

- **500 mapas de prueba de COCO**, degradados y con una sola semilla: acierto 0,899 y KID 78,5 ± 3,3. El segmentador acierta 0,799 sobre fotos reales con sus mapas limpios, y 0,697 si a esas fotos se les piden los mapas degradados.
- **24 bocetos escritos por un agente**: acierto 0,729 y 0,768 con dos ruidos, contra 0,768 y 0,772 del maestro como corría en la página. El publicado respeta peor esos mapas. No hay una referencia medida, porque no existen fotos que les correspondan.
- **Líneas de base**, en la primera ronda y con 500 mapas: KID 16,6 ± 1,7 del vecino más cercano, 99,9 ± 3,9 del modelo de entonces, de 64 píxeles, y 175,2 ± 3,1 de una regresión de un paso. Entre fotos reales da −0,07 ± 0,18. No se repitió con el modelo publicado.
- **Pista de color**: el modelo que la recibió midió peor contra fotos reales que el que estaba en la página, con KID 83,6 ± 3,6 contra 73,6 ± 3,3, aunque los jueces de IA vieron un cambio notorio.
- **Más fotos**: el paso de 5.245 a 25.142, con la red de entonces, mejoró el KID y empeoró el acierto.
- **Estudiante contra maestro**: dos jueces de IA, a ciegas y con una paleta anterior, lo vieron más nítido y claramente mejor que el maestro como corría en la página. El estudiante estuvo siempre en la primera columna, y eso pudo influir.
- **Guía variable**: cuatro jueces de IA vieron a otro estudiante, destilado con ella, igual al publicado.
- **Memorización**: el control cumplió las condiciones fijadas de antemano, pero no prueba que el modelo no memorice. La prueba contra el maestro tuvo cerca de la mitad de la sensibilidad de controles previos, y quedó una duda abierta en mapas con nieve.

## Muestreo en el navegador

Resolver la ecuación en la máquina del visitante exige un motor de redes. **ONNX Runtime Web** ejecuta modelos desde JavaScript y, en CPU, usa WebAssembly. Solo reparte el trabajo en varios hilos si la página está aislada de otros orígenes (documentación oficial).

Con Euler no hay azar después del comienzo. El mismo ruido, el mismo mapa y el mismo modelo dan la misma imagen, salvo redondeo. Cambiar solo el mapa muestra su efecto; cambiar solo el ruido, otra muestra de la misma condición.

La ampliación **bicúbica** calcula cada píxel nuevo con sus vecinos y un núcleo cúbico (Keys, 1981). La **máscara de enfoque** suma la diferencia con una copia borrosa: si el píxel vale 0,6 y su copia borrosa 0,5, queda en 0,7. Marca bordes; no agrega información. La demo amplía la imagen y la enfoca solo al dibujarla en pantalla.

La demo corre con ONNX Runtime Web, en un hilo. Emulando un teléfono en una PC tardó de 0,69 a 0,95 s por imagen; no es un benchmark ni una prueba en un teléfono real.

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
