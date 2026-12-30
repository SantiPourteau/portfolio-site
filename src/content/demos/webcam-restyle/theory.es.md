---
title: "La teoría detrás del alumno que redibuja la webcam"
description: "Cómo aprende una red chica a copiar los dibujos de un maestro, por qué su función de pérdida borra lo que el maestro no repite, y qué necesita un navegador para correrla."
---

**Qué vas a poder explicar después de leer esto.** Qué separa el contenido del estilo. Qué se gana y qué techo se acepta al destilar un maestro en una red chica. Qué controla la fuerza en un modelo de difusión que parte de una imagen. Por qué L1 devuelve la mediana de los dibujos posibles. Qué ve una matriz de Gram y qué no. Por qué una red cuadro a cuadro puede parpadear. Y qué necesita un navegador para correrla. Los ejemplos usan números inventados para hacer la cuenta a mano. Las decisiones y los resultados del proyecto están en [el relato](/es/demos/webcam-restyle/#account).

## Transferencia de estilo

### Contenido y estilo

Una cara dibujada en carbonilla y la misma cara en neón comparten el contenido: quién es, dónde están los ojos. Cambia el estilo: qué trazos, colores y texturas aparecen.

Gatys et al. (2016) dieron una definición operativa con una red entrenada para clasificar imágenes. El contenido son las activaciones de una capa profunda, posición por posición. El estilo son las correlaciones entre activaciones, sin la posición. Si $F_{ik}$ es la activación del rasgo $i$ en la posición $k$, entre $N$ posiciones, la **matriz de Gram** es:

$$G_{ij} = \frac{1}{N} \sum_{k=1}^{N} F_{ik}\, F_{jk}$$

Ejemplo: dos rasgos y cuatro posiciones. "Línea" vale $(1, 0, 1, 0)$ y "rojo" también. Entonces $G_{12} = 2/4 = 0{,}5$: las líneas son rojas. Si "rojo" vale $(0, 1, 0, 1)$, $G_{12} = 0$: hay líneas y hay rojo, pero nunca juntos. Mover las cuatro posiciones, igual para ambos rasgos, no cambia $G$. Dice qué aparece junto, no dónde.

### De optimizar una imagen a entrenar una red

La formulación original no entrena nada. Parte de una imagen $x$ y la corrige paso a paso hasta que su contenido se parezca al de la foto $p$ y su estilo al del cuadro $a$:

$$x^* = \arg\min_x\; \alpha\, L_{\text{contenido}}(x, p) + \beta\, L_{\text{estilo}}(x, a)$$

Es lenta porque cada imagen nueva exige resolver el problema otra vez, con muchas pasadas por la red. La alternativa es entrenar una red que dé el resultado en una sola pasada. Johnson et al. (2016) informan una diferencia de tres órdenes de magnitud.

La demo usa una red de una sola pasada, entrenada con un dibujo objetivo para cada foto.

## Destilación: un maestro y un alumno

Un modelo caro resuelve bien la tarea y uno barato aprende a imitar sus respuestas. Eso es **destilar** (Hinton et al., 2015). En la versión clásica, para clasificación, el alumno copia las probabilidades del maestro.

Con imágenes hay una variante más simple, la **regresión supervisada sobre pares**. El maestro $T$ dibuja cada foto $x_i$ en el estilo $e$, los dibujos se guardan, y el alumno $S_\phi$ minimiza la distancia:

$$\min_\phi\; \sum_{i,\,e} \ell\big(S_\phi(x_i, e),\; T_e(x_i)\big)$$

La demo usa esta variante.

Se gana libertad: el maestro puede ser lento, necesitar otra máquina o no ser una red. Se acepta un techo. Con una distancia $d$ que cumpla la desigualdad triangular y un dibujo ideal $I$:

$$d(T, I) - d(S, T) \;\le\; d(S, I) \;\le\; d(S, T) + d(T, I)$$

Ejemplo: si el maestro está a 0,30 del ideal y el alumno a 0,05 del maestro, el alumno está a 0,25 del ideal en el mejor caso. Copiar mejor no arregla a un maestro malo.

<figure>

![Esquema de arriba hacia abajo en cuatro bloques. Uno: el maestro, fuera de línea, dibuja un retrato sintético; la difusión hace neón, mármol, pop art y plano, y una regla fija hace carbonilla y cartoon. Dos: los pares de foto y dibujo se guardan en disco. Tres: el alumno recibe la foto y el estilo, y una pérdida compara su salida con el dibujo guardado. Cuatro, debajo de una línea que separa "antes" de "en la página": en el navegador solo corre el alumno, en un archivo ONNX, que recibe un cuadro de cámara y el estilo y da un cuadro dibujado.](./theory-figures/pipeline.es.svg)

<figcaption>

Configuración de la demo. El alumno solo conoce al maestro a través de los pares guardados. Ni el maestro ni la red VGG-16 viajan a la página.

</figcaption>
</figure>

## El maestro

### Difusión: dibujar sacando ruido

A una imagen se le suma ruido hasta que no queda nada reconocible. Si una red aprende a adivinar qué ruido se sumó, se puede hacer el camino inverso: partir de ruido y sacarlo de a poco.

Con $\varepsilon$ gaussiano y un número $\bar\alpha_t$ que baja de casi 1 a casi 0, la versión ruidosa de $x_0$ en el paso $t$ sale de una sola cuenta, y la red $\varepsilon_\theta$ se entrena para predecir el ruido (Ho et al., 2020):

$$x_t = \sqrt{\bar\alpha_t}\; x_0 + \sqrt{1 - \bar\alpha_t}\; \varepsilon, \qquad L = \mathbb{E}\big[\lVert \varepsilon - \varepsilon_\theta(x_t, t) \rVert^2\big]$$

Ejemplo con un píxel: $x_0 = 0{,}5$, $\bar\alpha_t = 0{,}64$ y $\varepsilon = -1$ dan $x_t = 0{,}8 \cdot 0{,}5 - 0{,}6 = -0{,}2$. Si la red predice $-0{,}9$, la estimación de la imagen es $(-0{,}2 + 0{,}6 \cdot 0{,}9)/0{,}8 = 0{,}425$. Como no es exacta, se avanza en varios pasos.

Cuatro piezas completan el maestro:

- **Difusión latente.** El ruido se saca en una versión comprimida de la imagen, y un decodificador la devuelve a píxeles (Rombach et al., 2022). Con reducción de 8 por lado y 4 canales, $512 \times 512 \times 3 = 786.432$ números pasan a $64 \times 64 \times 4 = 16.384$: 48 veces menos.
- **Muestreador.** Decide cómo ir de ruido a imagen. DPM-Solver++ integra la ecuación diferencial del proceso con un método de orden alto; sus autores informan buena calidad con 15 a 20 pasos (Lu et al., 2022).
- **Guía sin clasificador.** La red predice con el texto y sin él, y se exagera la diferencia (Ho y Salimans, 2022): $\hat\varepsilon = \varepsilon_{\text{sin}} + s\,(\varepsilon_{\text{con}} - \varepsilon_{\text{sin}})$. Con 0,10 sin texto, 0,16 con texto y $s = 7$, da $0{,}10 + 7 \cdot 0{,}06 = 0{,}52$. Más guía da más apego al texto y menos variedad.
- **ControlNet.** Una copia entrenable de parte de la red recibe una imagen de control, por ejemplo un mapa de bordes, y suma su señal a la red original congelada (Zhang et al., 2023). Los bordes de Canny (1986) marcan dónde la intensidad cambia de golpe.

La demo usa estas piezas para neón, mármol, pop art y plano.

### Partir de una imagen: la fuerza

Para redibujar una foto se le suma ruido hasta un punto intermedio y se saca desde ahí. Es la idea de SDEdit (Meng et al., 2022), conocida como *img2img*. La **fuerza** elige ese punto: con 0 queda la imagen de entrada; con 1, casi nada de ella.

Con 20 pasos y fuerza 0,6 se corren los últimos 12. Las manchas grandes de color sobreviven mejor al ruido. Por eso importa de qué imagen se parte.

En la demo, la difusión no parte de la foto, sino de una versión recoloreada por una regla fija.

### Reglas fijas: un maestro sin red

Un filtro clásico también puede ser maestro. Dos operaciones típicas:

- **Contraste local.** Se suma a cada píxel su diferencia con el entorno desenfocado. Un ojo de valor 60 en una zona de valor 80 pasa a $60 + (60 - 80) = 40$: resalta aunque toda la cara sea oscura.
- **Suavizar sin borrar bordes, y cortar en niveles.** El filtro bilateral promedia solo vecinos cercanos en posición y en color (Tomasi y Manduchi, 1998). Después la claridad se redondea: con niveles de 20 centrados, 53 y 45 pasan a 50. El degradé se vuelve plano.

En la demo, carbonilla usa contraste local, y cartoon, filtro bilateral y niveles de claridad.

## El alumno por dentro

### Bajar, pensar, subir

Reconocer una ceja exige contexto; dibujarla en su lugar exige detalle. Un **encoder-decoder** baja la resolución para ver contexto y después la recupera. Los **atajos** llevan el detalle del encoder al decoder. Es la idea de la U-Net (Ronneberger et al., 2015), que concatena los canales; otra opción es sumarlos.

En el fondo van **bloques residuales**, que calculan una corrección, $y = x + f(x)$. Son más fáciles de optimizar (He et al., 2016).

La última capa también importa. Una sigmoide acota la salida entre 0 y 1, pero cerca de los extremos su derivada, $s(1-s)$, es casi 0: con $s = 0{,}999$ vale 0,001, y casi no llega gradiente para corregirla. La demo suma los atajos y deja la salida lineal.

### Campo receptivo

Es la porción de entrada que puede influir en un píxel de salida. Una convolución de $3 \times 3$ con **dilatación** $d$ saltea píxeles y suma $2d$ al campo con los mismos pesos (Yu y Koltun, 2016). Tres con $d = 1$ ven $1 + 2 + 2 + 2 = 7$ píxeles. Con $d = 1, 2, 4$ ven $1 + 2 + 4 + 8 = 15$. Y a 1/8 de resolución, cada paso vale 8 píxeles de la entrada.

Si todo el campo ve un gris liso, la salida también es lisa: la misma cuenta sobre los mismos valores da lo mismo. En la demo, el campo receptivo es mayor que el lado del cuadro.

### Un estilo por perilla: FiLM

Una sola red puede dibujar varios estilos si algo le dice cuál. **FiLM** (Perez et al., 2018) multiplica cada canal por una escala y le suma un sesgo, que dependen de la condición:

$$\operatorname{FiLM}(h_c \mid e) = \gamma_{e,c}\, h_c + \beta_{e,c}$$

Ejemplo: la activación de un canal vale 0,4. Un estilo con escala 1,5 y sesgo −0,2 la deja en 0,4. Otro con escala 0,5 y sesgo −0,3 la lleva a −0,1, y la ReLU que sigue la apaga. Las convoluciones se comparten. La demo elige el estilo de esta manera.

### Normalización por instancia

La normalización por instancia resta la media y divide por el desvío de cada canal, calculados sobre toda la imagen. Ayudó en transferencia de estilo de una pasada (Ulyanov et al., 2016). Tiene un costo: cada píxel pasa a depender de todos.

Ejemplo: una zona vale 10, con media 5 y desvío 2,5; normalizada, 2. Entra una lámpara en cuadro y la media pasa a 7 y el desvío a 3: la misma zona da 1. No cambió, pero su dibujo sí. La demo no la usa.

<figure>

![Diagrama en U del alumno. El encoder baja en cuatro cajas: 16 canales a 256 por 256, 32 a 128, 64 a 64 y 128 a 32. En el fondo hay seis bloques residuales con dilataciones 1, 2, 4, 1, 2 y 4. El decoder sube en tres cajas: 64 canales a 64, 32 a 128 y 16 a 256; antes de cada una, un signo más suma el atajo del encoder. Un vector de estilo de seis números llega con flechas finas a las convoluciones. Un detalle muestra el orden: convolución de 3 por 3, escala y sesgo por canal, ReLU.](./theory-figures/student.es.svg)

<figcaption>

Configuración de la demo. Los pesos de las convoluciones son los mismos para los seis estilos: el estilo solo entra por la escala y el sesgo de FiLM (en cada bloque residual, en la primera de sus dos convoluciones). No se dibujan las convoluciones de 1 × 1 ni la de salida.

</figcaption>
</figure>

## Qué se le pide: funciones de pérdida

### L1 a varias escalas

L1 es el promedio de las diferencias absolutas por píxel. Es estricta con la posición: si el objetivo es $(0, 1, 1, 1)$ y la salida $(1, 0, 1, 1)$, un trazo corrido un píxel cuesta $2/4 = 0{,}5$. A media resolución, promediando de a dos, ambos dan $(0{,}5;\ 1)$ y el costo es 0. La escala fina pide detalle; la gruesa, masas. La demo usa esta pérdida como término principal.

### Por qué L1 devuelve la mediana

Una misma foto admite muchos dibujos válidos y la red da uno solo. ¿Cuál le conviene?

Ejemplo con un píxel. En cinco dibujos válidos vale 0, 0, 0, 1 y 1. Responder 0 cuesta en total 2 con L1. Responder el promedio, 0,4, cuesta $3 \cdot 0{,}4 + 2 \cdot 0{,}6 = 2{,}4$. Gana 0, la **mediana**. Con error cuadrático (L2) se da vuelta: 0 cuesta 2, y 0,4 cuesta $3 \cdot 0{,}16 + 2 \cdot 0{,}36 = 1{,}2$. Gana la **media**.

En general, la derivada del costo esperado se anula cuando:

$$\frac{d}{dc}\,\mathbb{E}\,|Y - c| = P(Y < c) - P(Y > c) = 0$$

$$\frac{d}{dc}\,\mathbb{E}\,(Y - c)^2 = 2\,(c - \mathbb{E}[Y]) = 0$$

La primera condición define la mediana; la segunda, la media. Isola et al. (2017) usan el mismo argumento para explicar los colores grisáceos.

Ahora un trazo con halo, de perfil $(0{,}5;\ 1;\ 0{,}5)$, que tres dibujos ponen centrado en los píxeles 3, 4 y 5. La mediana, píxel por píxel:

| Píxel | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- |
| Dibujo A | 0,5 | 1 | 0,5 | 0 | 0 |
| Dibujo B | 0 | 0,5 | 1 | 0,5 | 0 |
| Dibujo C | 0 | 0 | 0,5 | 1 | 0,5 |
| Mediana | 0 | 0,5 | 0,5 | 0,5 | 0 |

Ningún dibujo tiene esa línea: el pico bajó de 1 a 0,5. Blanda y apagada. Si el trazo es fino y se mueve más, la mediana es el fondo: desaparece. Lo que cambia de un dibujo válido a otro se pierde; lo que se repite queda.

<figure>

![Cinco filas con el brillo de un trazo en los píxeles 2 a 6, cada una con barras y con una tira de píxeles. Los dibujos A, B y C tienen un pico de brillo 1 en los píxeles 3, 4 y 5. La mediana es una meseta de 0,5 en los píxeles 3 a 5. La media vale 0,17, 0,5, 0,67, 0,5 y 0,17.](./theory-figures/median.es.svg)

<figcaption>

Cada dibujo válido tiene un trazo brillante; la mejor respuesta única, con L1 o con L2, tiene uno apagado.

</figcaption>
</figure>

### Pedir textura sin pedir el lugar

El grano no se puede acertar píxel a píxel, pero se puede pedir que haya grano de ese tipo. Una **pérdida de textura** compara las matrices de Gram de la salida y del objetivo, con las activaciones de una red ya entrenada y congelada, habitualmente VGG-16 (Simonyan y Zisserman, 2015).

Tiene un punto débil: $G$ es un promedio. Para llegar a $0{,}5$ con cuatro posiciones sirven dos con producto 1, o una sola con producto 2. Una mancha intensa en un rincón puede compensar la textura que falta en el resto.

La demo usa esta pérdida solo en carbonilla y mármol.

### Otras pérdidas: discriminador y parches

Un **discriminador** es una red que aprende a distinguir dibujos del maestro de dibujos del alumno, mientras este aprende a engañarla (Goodfellow et al., 2014). Combinado con L1, castiga lo borroso porque se nota falso (Isola et al., 2017). Pero nada garantiza que el detalle inventado sea el correcto.

La **distancia de Wasserstein en rebanadas** proyecta los parches de cada imagen sobre direcciones al azar, ordena los números y compara las listas (Heitz et al., 2021). Con $(0{,}2;\ 0{,}8;\ 0{,}5)$ y $(0{,}5;\ 0{,}3;\ 0{,}8)$, posición por posición la diferencia media es 0,37. Ordenadas, $(0{,}2;\ 0{,}5;\ 0{,}8)$ y $(0{,}3;\ 0{,}5;\ 0{,}8)$, es 0,03. También olvida el lugar.

La demo no usa ninguna de las dos.

## Datos sintéticos y su sesgo

Si las fotos de entrenamiento salen de una distribución y las de uso de otra, el error medido en la primera no predice el de la segunda. Cada conjunto trae su propio sesgo (Torralba y Efros, 2011).

Los datos sintéticos permiten diseñar el conjunto, pero heredan los límites del generador. Y un filtro cambia la mezcla si no descarta parejo. Ejemplo: de 100 personas, 20 son de un grupo. Si se eliminan 5 y todas son de ahí, el grupo pasa de 20 % a $15/95 \approx 15{,}8$ %.

Además, elegir un modelo con los mismos datos con los que se lo informa da un resultado optimista (Cawley y Talbot, 2010). Dos modelos con error real 0,050 miden 0,048 y 0,053 por azar. Se elige el primero y se publica 0,048.

La demo se entrenó con retratos de personas sintéticas.

## Consistencia entre cuadros

Una red cuadro a cuadro no tiene memoria. Si dos cuadros casi iguales reciben trazos distintos, el video parpadea (Lai et al., 2018).

Restar cuadros no alcanza, porque el movimiento también cambia píxeles. Primero se mueve el cuadro anterior según la escena, y recién ahí se compara. Eso es el **error de deformación** (*warping error*). En su versión con valor absoluto, sobre los píxeles visibles en ambos cuadros:

$$E = \frac{1}{|M|} \sum_{i \in M} \big|\, O_t(i) - W(O_{t-1})(i) \,\big|$$

Ejemplo: $O_{t-1} = (1, 0, 1, 1)$ y la escena se corre un píxel a la derecha. El cuadro anterior, movido, es $(\cdot, 1, 0, 1)$. Si el nuevo es $(1, 1, 0, 1)$, el error es 0. Si la línea salió en 0,3, es $0{,}3/3 = 0{,}1$.

Un desenfoque baja este error sin mejorar nada: conviene leerlo junto a la nitidez.

Al entrenar también se puede pedir coherencia entre una imagen y su versión movida; la demo no usa ese término.

## Del entrenamiento al navegador

### Un archivo que describe cuentas

**ONNX** guarda un modelo como un grafo: qué operaciones se hacen, en qué orden y con qué pesos. El **opset** es la versión del catálogo de operaciones, y le dice a quien lo ejecuta qué significa cada una (ONNX, documentación oficial).

Los pesos pueden ir en 32 bits (*float32*) o con menos precisión. Cuantizar achica el archivo y redondea: con 8 bits para el rango de −1 a 1, el escalón es $2/255 \approx 0{,}008$. La demo usa *float32*.

### Quién hace las cuentas

**WebAssembly** corre código compilado en la CPU, dentro del navegador. **WebGPU** da acceso a la placa gráfica (W3C). ONNX Runtime Web puede usar cualquiera de los dos; con WebAssembly corren todos los operadores de ONNX, con WebGPU solo una parte.

Para repartir el trabajo entre hilos, WebAssembly necesita memoria compartida, `SharedArrayBuffer`. Los navegadores la restringieron en 2018 por Spectre, un ataque que permite leer datos ajenos. Hoy la habilitan solo si la página está **aislada de otros orígenes** (MDN). Eso se pide con dos cabeceras: COOP, que la separa de ventanas ajenas, y COEP, que exige permiso explícito a los recursos de afuera. La política de contenido (CSP) es otra cosa: limita de dónde se carga y a dónde se conecta la página.

<figure>

![Flujo de arriba hacia abajo dentro de un marco rotulado "navegador". Un cuadro de video se recorta a 256 por 256 y pasa a un tensor de 1 por 3 por 256 por 256, en float32, con valores de 0 a 1. Ese tensor y el estilo, de 1 por 6, entran a ONNX Runtime Web, que corre en un worker el mismo archivo por uno de dos caminos: WebGPU si hay una GPU real, WebAssembly en la CPU si no. El tensor de salida se dibuja en el lienzo. Ninguna flecha sale del marco.](./theory-figures/browser.es.svg)

<figcaption>

Configuración de la demo. Los dos caminos corren el mismo archivo ONNX, y todo el recorrido ocurre dentro del navegador. En la CPU, usar varios hilos exige las cabeceras COOP y COEP.

</figcaption>
</figure>

La demo usa WebGPU si hay una GPU real y, si no, WebAssembly.

## Referencias

- Canny, J. (1986). *A Computational Approach to Edge Detection*. IEEE Transactions on Pattern Analysis and Machine Intelligence, PAMI-8(6), 679-698. [doi:10.1109/TPAMI.1986.4767851](https://doi.org/10.1109/TPAMI.1986.4767851)
- Cawley, G. C. y Talbot, N. L. C. (2010). *On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation*. Journal of Machine Learning Research, 11, 2079-2107. [jmlr.org](https://www.jmlr.org/papers/v11/cawley10a.html)
- Gatys, L. A., Ecker, A. S. y Bethge, M. (2016). *Image Style Transfer Using Convolutional Neural Networks*. CVPR 2016, 2414-2423. [doi:10.1109/CVPR.2016.265](https://doi.org/10.1109/CVPR.2016.265)
- Goodfellow, I. J. et al. (2014). *Generative Adversarial Nets*. NIPS 2014. [arXiv:1406.2661](https://arxiv.org/abs/1406.2661)
- He, K., Zhang, X., Ren, S. y Sun, J. (2016). *Deep Residual Learning for Image Recognition*. CVPR 2016. [arXiv:1512.03385](https://arxiv.org/abs/1512.03385)
- Heitz, E., Vanhoey, K., Chambon, T. y Belcour, L. (2021). *A Sliced Wasserstein Loss for Neural Texture Synthesis*. CVPR 2021, 9407-9415. [arXiv:2006.07229](https://arxiv.org/abs/2006.07229)
- Hinton, G., Vinyals, O. y Dean, J. (2015). *Distilling the Knowledge in a Neural Network*. NIPS 2014 Deep Learning Workshop. [arXiv:1503.02531](https://arxiv.org/abs/1503.02531)
- Ho, J., Jain, A. y Abbeel, P. (2020). *Denoising Diffusion Probabilistic Models*. NeurIPS 2020. [arXiv:2006.11239](https://arxiv.org/abs/2006.11239)
- Ho, J. y Salimans, T. (2022). *Classifier-Free Diffusion Guidance*. [arXiv:2207.12598](https://arxiv.org/abs/2207.12598)
- Isola, P., Zhu, J.-Y., Zhou, T. y Efros, A. A. (2017). *Image-to-Image Translation with Conditional Adversarial Networks*. CVPR 2017. [arXiv:1611.07004](https://arxiv.org/abs/1611.07004)
- Johnson, J., Alahi, A. y Fei-Fei, L. (2016). *Perceptual Losses for Real-Time Style Transfer and Super-Resolution*. ECCV 2016, 694-711. [arXiv:1603.08155](https://arxiv.org/abs/1603.08155)
- Lai, W.-S., Huang, J.-B., Wang, O., Shechtman, E., Yumer, E. y Yang, M.-H. (2018). *Learning Blind Video Temporal Consistency*. ECCV 2018. [arXiv:1808.00449](https://arxiv.org/abs/1808.00449)
- Lu, C., Zhou, Y., Bao, F., Chen, J., Li, C. y Zhu, J. (2022). *DPM-Solver++: Fast Solver for Guided Sampling of Diffusion Probabilistic Models*. Publicado después en Machine Intelligence Research, 22(4), 730-751 (2025). [arXiv:2211.01095](https://arxiv.org/abs/2211.01095)
- MDN Web Docs. *SharedArrayBuffer* y *Window: crossOriginIsolated property*. [SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer), [crossOriginIsolated](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)
- Meng, C., He, Y., Song, Y., Song, J., Wu, J., Zhu, J.-Y. y Ermon, S. (2022). *SDEdit: Guided Image Synthesis and Editing with Stochastic Differential Equations*. ICLR 2022. [arXiv:2108.01073](https://arxiv.org/abs/2108.01073)
- ONNX. *ONNX Concepts*. [onnx.ai](https://onnx.ai/onnx/intro/concepts.html)
- ONNX Runtime. *Web* y *The 'env' Flags and Session Options*. [onnxruntime.ai](https://onnxruntime.ai/docs/tutorials/web/), [opciones](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
- Perez, E., Strub, F., de Vries, H., Dumoulin, V. y Courville, A. (2018). *FiLM: Visual Reasoning with a General Conditioning Layer*. AAAI 2018. [arXiv:1709.07871](https://arxiv.org/abs/1709.07871)
- Rombach, R., Blattmann, A., Lorenz, D., Esser, P. y Ommer, B. (2022). *High-Resolution Image Synthesis with Latent Diffusion Models*. CVPR 2022. [arXiv:2112.10752](https://arxiv.org/abs/2112.10752)
- Ronneberger, O., Fischer, P. y Brox, T. (2015). *U-Net: Convolutional Networks for Biomedical Image Segmentation*. MICCAI 2015. [arXiv:1505.04597](https://arxiv.org/abs/1505.04597)
- Simonyan, K. y Zisserman, A. (2015). *Very Deep Convolutional Networks for Large-Scale Image Recognition*. ICLR 2015. [arXiv:1409.1556](https://arxiv.org/abs/1409.1556)
- Tomasi, C. y Manduchi, R. (1998). *Bilateral Filtering for Gray and Color Images*. ICCV 1998, 839-846. [doi:10.1109/ICCV.1998.710815](https://doi.org/10.1109/ICCV.1998.710815)
- Torralba, A. y Efros, A. A. (2011). *Unbiased Look at Dataset Bias*. CVPR 2011, 1521-1528. [doi:10.1109/CVPR.2011.5995347](https://doi.org/10.1109/CVPR.2011.5995347)
- Ulyanov, D., Vedaldi, A. y Lempitsky, V. (2016). *Instance Normalization: The Missing Ingredient for Fast Stylization*. [arXiv:1607.08022](https://arxiv.org/abs/1607.08022)
- W3C. *WebGPU*, *WebAssembly Core Specification* y *Content Security Policy Level 3*. [WebGPU](https://www.w3.org/TR/webgpu/), [WebAssembly](https://www.w3.org/TR/wasm-core-2/), [CSP](https://www.w3.org/TR/CSP3/)
- Yu, F. y Koltun, V. (2016). *Multi-Scale Context Aggregation by Dilated Convolutions*. ICLR 2016. [arXiv:1511.07122](https://arxiv.org/abs/1511.07122)
- Zhang, L., Rao, A. y Agrawala, M. (2023). *Adding Conditional Control to Text-to-Image Diffusion Models*. ICCV 2023. [arXiv:2302.05543](https://arxiv.org/abs/2302.05543)
