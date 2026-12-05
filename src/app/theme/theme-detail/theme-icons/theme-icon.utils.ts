/*
import { DomSanitizer, SafeUrl } from '@angular/platform-browser'

import { Icon } from 'src/app/shared/generated'

const DEFAULT_ICON_SIZE = 16 // iconify defaults

// Prepare SVG with Icon dimensions
export function prepareSVGIconSrc(sanitizer: DomSanitizer, icon: Icon): SafeUrl | undefined {
  if (!icon.body) return undefined
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 
    ${icon.width ?? DEFAULT_ICON_SIZE} 
    ${icon.height ?? DEFAULT_ICON_SIZE}" width="${icon.width ?? DEFAULT_ICON_SIZE}" height="${icon.height ?? DEFAULT_ICON_SIZE}">${icon.body}</svg>`
  return sanitizer.bypassSecurityTrustUrl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
}
*/
import { DomSanitizer, SafeUrl } from '@angular/platform-browser'
import DOMPurify from 'dompurify'
import { Icon } from 'src/app/shared/generated'

const DEFAULT_ICON_SIZE = 16

export function prepareSVGIconSrc(sanitizer: DomSanitizer, icon: Icon): SafeUrl | undefined {
  if (!icon.body) return undefined

  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${icon.width ?? DEFAULT_ICON_SIZE} ${icon.height ?? DEFAULT_ICON_SIZE}" width="${icon.width ?? DEFAULT_ICON_SIZE}" height="${icon.height ?? DEFAULT_ICON_SIZE}">${icon.body}</svg>`

  const cleanSvg = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } })

  return sanitizer.bypassSecurityTrustUrl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cleanSvg)) // NOSONAR: sanitized via DOMPurify
}
