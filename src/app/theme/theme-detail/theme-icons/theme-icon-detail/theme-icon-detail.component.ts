import { ChangeDetectionStrategy, Component, computed, inject, input, output, resource } from '@angular/core'
import { DomSanitizer } from '@angular/platform-browser'
import { TranslateModule } from '@ngx-translate/core'

import { FloatLabelModule } from 'primeng/floatlabel'
import { InputTextModule } from 'primeng/inputtext'
import { TooltipModule } from 'primeng/tooltip'

import { AngularAcceleratorPrimeNgModule, AngularAcceleratorModule } from '@onecx/angular-accelerator'
import { IconService } from '@onecx/angular-integration-interface'

import { Icon } from 'src/app/shared/generated'
import { prepareSVGIconSrc } from '../theme-icon.utils'

type DetailRow = { id: string; labelKey: string; value: string }

@Component({
  selector: 'app-theme-icon-detail',
  standalone: true,
  imports: [
    TranslateModule,
    AngularAcceleratorPrimeNgModule,
    FloatLabelModule,
    InputTextModule,
    TooltipModule,
    AngularAcceleratorModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icon-detail.component.html',
  styleUrls: ['./theme-icon-detail.component.scss']
})
export class ThemeIconDetailComponent {
  private readonly sanitizer = inject(DomSanitizer)
  private readonly iconService = inject(IconService)
  // signals
  public readonly icon = input<Icon | undefined>(undefined)
  public readonly isCurrentTheme = input.required<boolean>()
  // emits the new locked state so the parent (which owns the api) can persist it
  public readonly lockedChange = output<{ id: string; prefix: string; locked: boolean }>()
  // the icon body rendered as an image
  public readonly svgSrc = computed<string | undefined>(() => {
    const icon = this.icon()
    return icon ? (prepareSVGIconSrc(this.sanitizer, icon) as string) : undefined
  })
  // the css icon class is only displayed for the current theme, so the request is only made then
  public readonly svgResource = resource({
    request: () => ({ name: this.icon()?.name, current: this.isCurrentTheme() }),
    loader: async ({ request: { name, current } }) => {
      if (!current || !name) return undefined
      return await this.iconService.requestIcon(name, 'svg')
    }
  })
  public readonly getIconCSS = computed(() => this.svgResource.value())
  // rows of the properties of the selected icon
  public readonly rows = computed<DetailRow[]>(() => {
    const icon = this.icon()
    if (!icon) return []
    return [
      { id: 'id', labelKey: 'ICONSET.ICONS.DETAIL.ID', value: icon.id ?? '' },
      { id: 'name', labelKey: 'ICONSET.ICONS.DETAIL.NAME', value: icon.name ?? '' },
      { id: 'type', labelKey: 'ICONSET.ICONS.DETAIL.TYPE', value: icon.type ?? '' },
      { id: 'prefix', labelKey: 'ICONSET.ICONS.DETAIL.PREFIX', value: icon.prefix ?? '' },
      { id: 'version', labelKey: 'ICONSET.ICONS.DETAIL.VERSION', value: icon.version ?? '' },
      { id: 'parent', labelKey: 'ICONSET.ICONS.DETAIL.PARENT', value: icon.parent ?? '' },
      { id: 'locked', labelKey: 'ICONSET.ICONS.DETAIL.LOCKED', value: icon.locked ? 'YES' : 'NO' },
      {
        id: 'size',
        labelKey: 'ICONSET.ICONS.DETAIL.SIZE',
        value: icon.width != null && icon.height != null ? `${icon.width} x ${icon.height}` : ''
      }
    ]
  })

  public manageLock(locked: boolean) {
    const icon = this.icon()
    if (!icon) return
    this.lockedChange.emit({ id: icon?.id ?? '', prefix: icon?.prefix ?? '', locked })
  }
}
