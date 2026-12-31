## Qué se quiso hacer

La idea es dibujar un paisaje sin saber dibujar. Se pinta un mapa tosco con siete pinceles (cielo, montaña, agua, árboles, pasto, nieve y arena o tierra) y un modelo chico inventa una imagen que intenta seguirlo.

Un mapa así dice muy poco: dónde va el agua, pero no si hay olas ni qué luz tiene el día. Muchas fotos distintas le corresponden, y el modelo tiene que elegir una. Además, todo debía correr en el navegador de quien visita la página, sin un servidor que haga el trabajo pesado.

## La idea central

El modelo usa **flow matching**, una técnica actual para generar imágenes, emparentada con la difusión. Se parte de ruido, como la nieve de un televisor sin señal. Durante el entrenamiento, la red ve mezclas de ruido y foto en distintas proporciones y aprende hacia dónde mover cada píxel para acercarse a la foto. Para generar, se empieza con ruido puro y se siguen esas indicaciones en unos pocos pasos. Otro ruido da otro paisaje para el mismo mapa.

Cada paso obliga a consultar la red, y eso es lo que hace esperar al visitante. Para dar menos pasos se usó **destilación**: un modelo ya entrenado, el maestro, genera miles de imágenes, y otro, el estudiante, aprende a llegar a esos resultados en menos pasos. El estudiante consulta la red 4 veces por imagen; el maestro, tal como corría antes en esta página, 16.

## Cómo se hizo

Primero se entrenó una red con fotos de paisajes, cada una acompañada por un mapa que dice qué hay en cada zona. Tres de cada cuatro mapas se deformaron a propósito, para que se parecieran más a un boceto. De dónde salen las fotos y los mapas, con sus licencias, está en [la teoría](/es/demos/sketch2landscape/teoria/#datos-y-etiquetas).

Después se le dio a la red una pista de color: además de saber que una zona es agua, recibe un color para ella. Al generar, cada pincel tiene el suyo, fijo. Para los jueces de IA que compararon las imágenes el cambio fue notorio, aunque al medir el parecido con fotos reales el resultado empeoró. Ese modelo fue el maestro, y de él se destiló el que está publicado.

## Qué sale bien y qué sale mal

Con mapas sacados de fotos, el paisaje suele seguir lo pedido: otra red, que lee la imagen generada, coincide con el mapa en casi nueve de cada diez píxeles. Dos jueces de IA, a ciegas y con una paleta de colores anterior, vieron al estudiante más nítido y claramente mejor que el maestro como corría en la página. En cambio, con bocetos toscos respeta el mapa algo peor que él.

No es fotorrealista. Según jueces de IA, las cascadas salen como bandas celestes, los ríos como cintas, los objetos chicos parecen pegados, algunos troncos se deforman y parte de la nieve parece arena. Un mapa que no es un paisaje da un collage.

Un método mucho más simple, el vecino más cercano, busca la foto de entrenamiento cuyo mapa más se parece al pintado y la devuelve. Gana en realismo, porque devuelve fotos reales, pero no compone lo que se pintó. Se midió contra un modelo de la primera ronda, no contra el publicado.

No hay una evaluación con mapas dibujados por personas: los bocetos de prueba los escribió un agente. Y un control buscó si el modelo copia fotos de entrenamiento; lo pasó, pero eso no prueba que no memorice, y quedó una pregunta abierta en mapas con nieve. Las cifras están en [los resultados de la teoría](/es/demos/sketch2landscape/teoria/#resultados-de-la-demo).

## Los límites del entorno

El navegador condiciona casi todo. El modelo se descarga, así que tiene que pesar poco: son 11,8 MB. Lo calcula el procesador del visitante, en un solo hilo, así que cada consulta a la red cuenta. Emulando un teléfono en una PC tardó menos de un segundo por imagen; no es un benchmark ni una prueba en un teléfono real.

La imagen se genera a 128 × 128 píxeles. La página la amplía al doble y la enfoca, lo que marca los bordes pero no agrega detalle. El modelo publicado y su maestro se entrenaron en una sola placa de video de 12 GB, compartida con otros trabajos.

## Qué se podría probar en otro entorno

Un servidor con GPU permitiría una red más grande, más consultas por imagen y más resolución, a cambio de que el mapa salga del dispositivo. Es lo primero que cabría probar para buscar más detalle, pero los ensayos hechos no permiten prometer que baste con agrandar:

- **Una red más grande.** Con cuatro veces los parámetros, y sin la pista de color, dos jueces de IA vieron una mejora leve que un visitante notaría apenas o nada.
- **Más resolución.** Un piloto a 256 píxeles dio texturas más finas y escenas menos coherentes. Fue una comparación despareja, con cuatro veces menos pasos de entrenamiento y ocho veces menos fotos, mirada por un agente. Con más cómputo valdría la pena repetirla en igualdad de condiciones.
- **Más fotos.** Con la red de una ronda anterior, casi quintuplicarlas mejoró el realismo medido y empeoró el respeto del mapa. Yo preferí ese modelo, pero no se publicó: el actual viene de otra red, entrenada con más fotos todavía.

Tampoco justificaron el cambio una segunda red para ampliar la imagen, mapas de entrenamiento más toscos ni forzar más el seguimiento del mapa. Quedó sin probar generar en una versión comprimida de la imagen, como hacen los modelos de difusión latente, en vez de píxel por píxel. Exige entrenar otro modelo que comprima y descomprima.
