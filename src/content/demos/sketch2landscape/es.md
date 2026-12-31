## Qué se quiso hacer

La idea es dibujar un paisaje sin saber dibujar. Se pinta un mapa tosco con siete pinceles (cielo, montaña, agua, árboles, pasto, nieve y arena o tierra) y un modelo chico inventa una imagen que intenta seguirlo.

Un mapa así dice muy poco: dónde va el agua, pero no si hay olas ni qué luz tiene el día. Muchas fotos distintas le corresponden, y el modelo tiene que elegir una. Además, todo debía correr en el navegador de quien visita la página, sin un servidor que haga el trabajo pesado.

## La idea central

El modelo usa **flow matching**, una técnica actual para generar imágenes, emparentada con la difusión. Se parte de ruido, como la nieve de un televisor sin señal. Durante el entrenamiento, la red ve mezclas de ruido y foto en distintas proporciones y aprende hacia dónde mover cada píxel para acercarse a la foto. Para generar, se empieza con ruido puro y se siguen esas indicaciones en unos pocos pasos. Otro ruido da otro paisaje para el mismo mapa.

Cada paso obliga a consultar la red, y eso es lo que hace esperar al visitante. Para dar menos pasos se usó **destilación**: un modelo ya entrenado, el maestro, genera miles de imágenes, y otro, el estudiante, aprende a llegar a esos resultados en menos pasos. El estudiante consulta la red 4 veces por imagen; el maestro, tal como corría antes en esta página, 16.

## Cómo se hizo

Primero se entrenó una red con fotos de paisajes, cada una acompañada por un mapa que dice qué hay en cada zona. Tres de cada cuatro mapas se deformaron a propósito, para que se parecieran más a un boceto. De dónde salen las fotos y los mapas, con sus licencias, está en [la teoría](/es/demos/sketch2landscape/teoria/#datos-y-etiquetas).

Después se le dio a la red una pista de color: además de saber que una zona es agua, recibe un color para ella. Al generar, cada pincel tiene el suyo, fijo. Así el color de cada zona deja de quedar librado al azar, aunque al medir el parecido con fotos reales el resultado empeoró. Ese modelo fue el maestro, y de él se destiló el que está publicado.

## Qué sale bien y qué sale mal

Con mapas sacados de fotos, el paisaje suele seguir lo pedido: otra red, que lee la imagen generada, coincide con el mapa en casi nueve de cada diez píxeles. Con bocetos toscos, en cambio, el estudiante respeta el mapa algo peor que su maestro.

No es fotorrealista. Las cascadas salen como bandas celestes, los ríos como cintas, los objetos chicos parecen pegados, algunos troncos se deforman y parte de la nieve parece arena. Un mapa que no es un paisaje da un collage.

Un método mucho más simple, el vecino más cercano, busca la foto de entrenamiento cuyo mapa más se parece al pintado y la devuelve. Gana en realismo, porque devuelve fotos reales, pero no compone lo que se pintó. Se midió contra un modelo de la primera ronda, no contra el publicado.

No hay una evaluación con mapas dibujados por personas: los bocetos de prueba son sintéticos. Y un control buscó si el modelo copia fotos de entrenamiento; lo pasó, pero eso no prueba que no memorice, y quedó una pregunta abierta en mapas con nieve. Las cifras están en [los resultados de la teoría](/es/demos/sketch2landscape/teoria/#resultados-de-la-demo).

## Los límites del entorno

El navegador condiciona casi todo. El modelo se descarga, así que tiene que pesar poco: son 11,8 MB. Lo calcula el procesador del visitante, en un solo hilo, así que cada consulta a la red cuenta. Emulando un teléfono en una PC tardó menos de un segundo por imagen; no es un benchmark ni una prueba en un teléfono real.

La imagen se genera a 128 × 128 píxeles. La página la amplía al doble y la enfoca, lo que marca los bordes pero no agrega detalle. El modelo publicado y su maestro se entrenaron en una sola placa de video de 12 GB, compartida con otros trabajos.

## Qué se podría lograr en otro entorno

Casi todo lo que limita a esta demo viene de que tiene que descargarse y correr en un navegador. Sin esa restricción hay tres caminos conocidos para llegar a un resultado mejor.

**Un modelo más grande.** Una red con más parámetros puede representar más detalle y más variedad de escenas. Los modelos generativos que dan imágenes fotorrealistas tienen cientos o miles de millones de parámetros; este tiene 5,79 millones. Además suelen generar en una versión comprimida de la imagen y no píxel por píxel: la red se ocupa de la composición y otro modelo reconstruye la textura fina. Eso pide un servidor con GPU, y que el mapa salga del dispositivo.

**Más entrenamiento.** Estos modelos siguen mejorando durante mucho tiempo de entrenamiento, y cuanta más resolución, más necesitan. En una placa compartida, cada prueba compite por las mismas horas. Con más cómputo se puede entrenar más largo y a más resolución sin recortar pasos ni fotos.

**Mejores datos.** El modelo solo aprende lo que hay en sus fotos y en sus mapas. Parte de los mapas los hizo otra red, con sus errores, y ninguno lo dibujó una persona. Más fotos de paisajes, mapas revisados y bocetos hechos por gente acercarían el entrenamiento a lo que el visitante pinta de verdad.

Dentro de este entorno se hicieron ensayos chicos en esas tres direcciones: una red con cuatro veces los parámetros, un piloto a 256 píxeles y más fotos. Ninguno alcanzó para mostrar una mejora clara. Son saltos mucho menores que la distancia entre este modelo y uno grande.
