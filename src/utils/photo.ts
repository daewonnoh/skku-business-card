import type { PhotoShape } from '../types/card'

export interface ProcessedPhoto {
  dataUrl: string
  origWidth: number
  origHeight: number
}

function tracePhotoPath(
  ctx: CanvasRenderingContext2D,
  shape: PhotoShape,
  inset: number,
  w: number,
  h: number
): void {
  if (shape === 'circle') {
    const r = w / 2 - inset
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2)
    ctx.closePath()
  } else {
    const x = inset
    const y = inset
    const bw = w - inset * 2
    const bh = h - inset * 2
    const r = 52
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + bw - r, y)
    ctx.quadraticCurveTo(x + bw, y, x + bw, y + r)
    ctx.lineTo(x + bw, y + bh - r)
    ctx.quadraticCurveTo(x + bw, y + bh, x + bw - r, y + bh)
    ctx.lineTo(x + r, y + bh)
    ctx.quadraticCurveTo(x, y + bh, x, y + bh - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }
}

/**
 * 업로드된 프로필 사진을 명함 인쇄용 고해상도 PNG(투명 배경 크롭 + 미세 프레임 보더)로 변환합니다.
 * - rounded: 3:4 비율 (600x800px), 둥근 모서리 + 연회색 미세 테두리
 * - circle: 1:1 비율 (640x640px), 원형 + 연회색 미세 테두리
 */
export function processProfilePhoto(
  file: File,
  shape: PhotoShape
): Promise<ProcessedPhoto> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Invalid image file'))
    }
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const targetW = shape === 'circle' ? 640 : 600
      const targetH = shape === 'circle' ? 640 : 800
      const targetAspect = targetW / targetH

      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas context unavailable'))
        return
      }

      const inset = 2
      ctx.clearRect(0, 0, targetW, targetH)
      ctx.save()

      tracePhotoPath(ctx, shape, inset, targetW, targetH)
      ctx.clip()

      // Subtle paper-separation backdrop for pure-white studio portraits
      ctx.fillStyle = '#F8FAFC'
      ctx.fillRect(0, 0, targetW, targetH)

      // Center-crop (object-fit: cover)
      const srcAspect = img.width / img.height
      let sx = 0
      let sy = 0
      let sw = img.width
      let sh = img.height
      if (srcAspect > targetAspect) {
        sw = img.height * targetAspect
        sx = (img.width - sw) / 2
      } else {
        sh = img.width / targetAspect
        sy = (img.height - sh) / 2
      }

      ctx.drawImage(img, sx, sy, sw, sh, inset, inset, targetW - inset * 2, targetH - inset * 2)
      ctx.restore()

      // Clean hairline frame border (prevents floating cutout look & corner clipping artifacts)
      ctx.save()
      tracePhotoPath(ctx, shape, inset, targetW, targetH)
      ctx.strokeStyle = '#D6DEE8'
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.restore()

      resolve({
        dataUrl: canvas.toDataURL('image/png'),
        origWidth: img.width,
        origHeight: img.height,
      })
    }
    img.src = objectUrl
  })
}
