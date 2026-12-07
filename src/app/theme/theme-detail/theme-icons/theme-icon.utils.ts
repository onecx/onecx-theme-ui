import { DomSanitizer, SafeUrl } from '@angular/platform-browser'
import DOMPurify from 'dompurify'

import { Icon } from 'src/app/shared/generated'

const DEFAULT_ICON_SIZE = 16

export function prepareSVGIconSrc(sanitizer: DomSanitizer, icon: Icon): SafeUrl | undefined {
  if (!icon.body) return undefined

  // the viewBox must stay on one line: browsers normalize whitespace inside the attribute,
  // so a line break here would corrupt the value
  const width = icon.width ?? DEFAULT_ICON_SIZE
  const height = icon.height ?? DEFAULT_ICON_SIZE
  const rawSvg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    `${icon.body}</svg>`

  const cleanSvg = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } })

  return sanitizer.bypassSecurityTrustUrl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cleanSvg)) // NOSONAR: sanitized via DOMPurify
}
