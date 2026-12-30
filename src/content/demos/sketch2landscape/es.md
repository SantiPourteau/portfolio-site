## El problema

El visitante pinta un mapa tosco con siete pinceles y un modelo chico genera, en su navegador, un paisaje que intenta seguirlo.

## Los datos

El modelo del que deriva el publicado se entrenó con 42.991 fotos: 37.746 de Open Images (CC BY 2.0) y 5.245 de COCO 2017 (3.487 CC BY 2.0, 1.700 CC BY-SA 2.0 y 58 sin restricciones de copyright conocidas). Así lo declaran los conjuntos; la licencia de cada foto no se verificó en Flickr. En el conjunto base de COCO, cerca de dos tercios de las fotos tienen alguna persona, chica; en el resto no se midió. Entran en una clase «otro», que no tiene pincel.

Los mapas de COCO salen de sus anotaciones; los de Open Images los hizo sin conexión un modelo de terceros, DETR (`facebook/detr-resnet-50-panoptic`, Apache-2.0). Las anotaciones de ambos conjuntos son CC BY 4.0 (COCO Consortium y Google). Los manifiestos de [COCO](/demos/sketch2landscape/credits/coco_landscape_manifest_land60.csv) y de [Open Images](/demos/sketch2landscape/credits/openimages_pc_manifest.csv) listan origen y licencia de las fotos de entrenamiento y de prueba (columna `split`); el de COCO incluye además 191 excluidas, con esa columna vacía.

## El modelo

Es una U-Net de 5,79 millones de parámetros que, con flow matching, lleva ruido hasta una imagen. Recibe el mapa y un color fijo por pincel. Es un estudiante destilado: parte de los pesos de un modelo anterior y se ajustó con 40.000 imágenes que ese modelo generó a partir de los mapas de esas mismas fotos y, en el 45,4 % de los casos, también de sus colores medios. Usa 4 evaluaciones de la red por imagen; el anterior, 16.

Corre con ONNX Runtime Web y pesa 11,8 MB. Genera 128 × 128 píxeles, que la página amplía al doble y enfoca. Emulando un teléfono en una PC, con un hilo, tardó de 0,69 a 0,95 s por imagen; no es un benchmark ni una prueba en un teléfono real. Los pesos se publican bajo CC BY-SA 4.0.

## La línea de base

El vecino más cercano devuelve la foto de entrenamiento cuyo mapa más se parece al pedido. **Gana en realismo.** En la primera ronda, con 500 mapas, su KID ×1000 (distancia a las fotos reales; menos es mejor) fue 16,6 ± 1,7, contra 99,9 ± 3,9 del modelo de entonces, de 64 píxeles, y 175,2 ± 3,1 de una regresión de un paso. Entre fotos reales da −0,07 ± 0,18. Gana por construcción, pero no compone lo pintado. Esta comparación no se repitió con el modelo publicado.

## Qué se probó y no funcionó

- Una red con cuatro veces los parámetros: sin pista de color, dos jueces de IA la vieron algo mejor, pero un visitante lo notaría apenas o nada.
- Pasar de 5.245 a 25.142 fotos con la red de entonces: mejoró el KID y empeoró el respeto del mapa. Yo preferí ese modelo, pero no se publicó. El actual viene de otra red, la entrenada con 42.991.
- Generar directamente a 256 píxeles: textura más fina y escenas menos coherentes. Fue un piloto desparejo (4 veces menos pasos, 8 veces menos fotos), leído a ojo por un agente, sin verificador.
- Una segunda red para ampliar la imagen, mapas de entrenamiento más toscos o más guía: nada justificó el cambio.
- Otro estudiante, con guía variable: cuatro jueces de IA lo vieron igual al publicado.

Lo que más cambió la imagen, según jueces de IA, fue darle a la red el color de cada zona. Contra fotos reales midió peor que el modelo que estaba en la página: KID ×1000 83,6 ± 3,6 contra 73,6 ± 3,3.

## Evaluación

El respeto del mapa lo mide un segmentador propio. Su techo de referencia, 0,799, es lo que acierta sobre fotos reales con sus mapas limpios; una imagen generada puede superarlo porque se lee más fácil.

- En 500 mapas de prueba de COCO, degradados y con una sola semilla: acierto 0,899 (techo 0,799; las fotos reales, contra esos mapas, dan 0,697) y KID ×1000 78,5 ± 3,3.
- En 24 bocetos escritos por un agente: 0,729 y 0,768 con dos ruidos. Para bocetos no hay un techo medido: no existen fotos que les correspondan. El modelo anterior daba 0,768 y 0,772: el publicado respeta peor esos mapas.
- Dos jueces de IA, a ciegas y con una paleta anterior, lo vieron más nítido y claramente mejor que el modelo previo.

El control de memorización cumplió las condiciones fijadas de antemano, pero no prueba que el modelo no memorice: la prueba contra el modelo anterior tuvo cerca de la mitad de la sensibilidad de controles previos, y quedó una duda abierta en mapas con nieve.

## Límites conocidos

Según jueces de IA, las cascadas salen como bandas celestes, los ríos como cintas, los objetos chicos pegados, algunos troncos deformados y parte de la nieve como arena; los mapas que no son paisajes dan collages. No es fotorrealista. No hay evaluación registrada con mapas dibujados por personas.

## Quién lo hizo

Todo el código lo escribieron agentes de IA de programación de forma autónoma, con el objetivo y los límites que fijé. No audité el código ni los resultados: los números los midieron agentes y ninguna persona los reprodujo. Elegí entre versiones tempranas; el modelo publicado lo eligió un agente sin que yo lo viera [VERIFICAR: actualizar después de la prueba a mano de Santiago]. Nada preentrenado por terceros forma parte de lo publicado; esos modelos se usaron sin conexión: DETR para etiquetar y como segundo juez en algunas mediciones, y la red Inception del paquete `pytorch-fid` (Apache-2.0) para calcular el KID.
