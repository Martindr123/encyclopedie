// A photo added to a notion is made lighter before it is kept: at most 1600
// pixels wide or tall, as JPEG. A phone photo of 4 MB becomes about 300 KB, so
// the notes stay light on the device and in the repository.

const COTE_MAX = 1600

export async function alleger(fichier: Blob): Promise<Blob> {
  const image = await createImageBitmap(fichier)
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * echelle)
  canvas.height = Math.round(image.height * echelle)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise((resoudre, rejeter) =>
    canvas.toBlob(
      (b) => (b ? resoudre(b) : rejeter(new Error('image illisible'))),
      'image/jpeg',
      0.85,
    ),
  )
}
