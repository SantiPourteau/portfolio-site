# License of the model files / Licencia de los archivos de modelo

## English

**`landscape.onnx` and `landscape.json`** (the landscape model) are published under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Why: the model is distilled from another one trained on photos, and part of those photos are listed
as CC BY-SA 2.0. Whether weights are a derivative work of the training photos is an open question;
this license is the cautious choice.

Sources:

- Photos from [COCO 2017](https://cocodataset.org/): CC BY 2.0, CC BY-SA 2.0 or no known copyright
  restrictions, according to its metadata.
- Photos from [Open Images](https://storage.googleapis.com/openimages/web/index.html): CC BY 2.0,
  according to its metadata.
- COCO panoptic annotations: COCO Consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  They were converted to the 8 classes of this project.
- Open Images labels: Google LLC, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They
  were used to select photos.
- The maps of the Open Images photos were made offline by `facebook/detr-resnet-50-panoptic`
  (Apache-2.0), a third-party model that is not published here.

The licenses of the photos were not verified one by one on Flickr. The lists of photos, with URL,
license and, for Open Images, author, are `../credits/coco_landscape_manifest_land60.csv` and
`../credits/openimages_pc_manifest.csv`. They also include 1,191 photos that were not used for
training: only the rows with `train` in the `split` column were.

**`toy2d.onnx` and `toy2d.json`** (the figure with moving points) are not covered by this license.
That model was trained only on synthetic points computed by a formula; it does not derive from any
photo.

## Español

**`landscape.onnx` y `landscape.json`** (el modelo de paisajes) se publican bajo
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Por qué: el modelo se destiló de otro entrenado con fotos, y parte de esas fotos figuran como
CC BY-SA 2.0. Si unos pesos son obra derivada de las fotos de entrenamiento es una pregunta abierta;
esta licencia es la opción prudente.

Fuentes:

- Fotos de [COCO 2017](https://cocodataset.org/): CC BY 2.0, CC BY-SA 2.0 o sin restricciones de
  copyright conocidas, según sus metadatos.
- Fotos de [Open Images](https://storage.googleapis.com/openimages/web/index.html): CC BY 2.0, según
  sus metadatos.
- Anotaciones panópticas de COCO: COCO Consortium,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se convirtieron a las 8 clases de este
  proyecto.
- Etiquetas de Open Images: Google LLC, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  Se usaron para elegir fotos.
- Los mapas de las fotos de Open Images los hizo sin conexión `facebook/detr-resnet-50-panoptic`
  (Apache-2.0), un modelo de terceros que no se publica acá.

Las licencias de las fotos no se verificaron una por una en Flickr. Las listas de fotos, con URL,
licencia y, en Open Images, autor, son `../credits/coco_landscape_manifest_land60.csv` y
`../credits/openimages_pc_manifest.csv`. Incluyen también 1.191 fotos que no se usaron para
entrenar: solo se usaron las filas con `train` en la columna `split`.

**`toy2d.onnx` y `toy2d.json`** (la figura de los puntos que se mueven) no están alcanzados por esta
licencia. Ese modelo se entrenó solo con puntos sintéticos calculados con una fórmula; no deriva de
ninguna foto.
