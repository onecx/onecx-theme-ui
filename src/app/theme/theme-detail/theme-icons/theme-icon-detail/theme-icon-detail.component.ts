import { ChangeDetectionStrategy, Component, computed, inject, input, output, resource } from '@angular/core'
import { DomSanitizer, SafeUrl } from '@angular/platform-browser'
import { TranslateModule } from '@ngx-translate/core'

import { ButtonModule, ButtonDirective } from 'primeng/button'
import { TooltipModule } from 'primeng/tooltip'

import { AngularAcceleratorPrimeNgModule, AngularAcceleratorModule } from '@onecx/angular-accelerator'
import { IconService } from '@onecx/angular-integration-interface'

import { Utils } from 'src/app/shared/utils'
import { Icon } from 'src/app/shared/generated'
import { prepareSVGIconSrc } from '../theme-icon.utils'

export type IconTile = {
  index: number
  id: string | undefined
  name: string
  label: string
  locked: boolean
  parent: string | undefined
  src: SafeUrl | undefined
}

@Component({
  selector: 'app-theme-icon-detail',
  standalone: true,
  imports: [
    AngularAcceleratorModule,
    AngularAcceleratorPrimeNgModule,
    ButtonModule,
    ButtonDirective,
    TooltipModule,
    TranslateModule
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
  // the number of icons available in the current view; the hint is only shown when there are some
  public readonly iconCount = input<number>(0)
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
      return await this.iconService.requestIconClass(name, 'svg')
    }
  })
  public readonly getIconCSS = computed(() => this.svgResource.value())
  public Utils = Utils

  // the user flipped the lock/unlock button; the parent persists the new state
  public manageLock(locked: boolean): void {
    const icon = this.icon()
    if (!icon) return
    this.lockedChange.emit({ id: icon.id ?? '', prefix: icon.prefix ?? '', locked })
  }
}
