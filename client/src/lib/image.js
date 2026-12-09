// Shrinks a phone photo before it is uploaded, so uploads stay quick on mobile data.
// Returns { blob, preview } where preview is a small local URL for display.
export function resizeImage(file, maxSide = 1400, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((blob) => (blob ? resolve({ blob, preview: URL.createObjectURL(blob) }) : reject(new Error('Could not prepare that image'))), 'image/jpeg', quality)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('That file could not be opened as an image'))
    }
    img.src = url
  })
}
