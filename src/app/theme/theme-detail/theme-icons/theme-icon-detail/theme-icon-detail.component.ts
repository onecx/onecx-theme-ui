import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, output } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { DomSanitizer } from '@angular/platform-browser'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { TranslateModule } from '@ngx-translate/core'

import { FloatLabelModule } from 'primeng/floatlabel'
import { InputTextModule } from 'primeng/inputtext'
import { ToggleButtonModule } from 'primeng/togglebutton'
import { TooltipModule } from 'primeng/tooltip'

import { AngularAcceleratorPrimeNgModule, AngularAcceleratorModule } from '@onecx/angular-accelerator'

import { Icon } from 'src/app/shared/generated'
import { prepareSVGIconSrc } from '../theme-icon.utils'

type DetailRow = { id: string; labelKey: string; value: string }

@Component({
  selector: 'app-theme-icon-detail',
  standalone: true,
  imports: [
    TranslateModule,
    AngularAcceleratorPrimeNgModule,
    ReactiveFormsModule,
    FloatLabelModule,
    InputTextModule,
    ToggleButtonModule,
    TooltipModule,
    AngularAcceleratorModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icon-detail.component.html',
  styleUrls: ['./theme-icon-detail.component.scss']
})
export class ThemeIconDetailComponent {
  private readonly sanitizer = inject(DomSanitizer)
  private readonly destroyRef = inject(DestroyRef)
  // signals
  public readonly icon = input<Icon | undefined>(undefined)
  // the locked state of the selected icon, driven by the toggle button
  public readonly lockedControl = new FormControl<boolean>(false)
  // emits the new locked state so the parent (which owns the api) can persist it
  public readonly lockedChange = output<{ id: string; prefix: string; locked: boolean }>()
  // the icon body rendered as an image
  public readonly svgSrc = computed<string | undefined>(() => {
    const icon = this.icon()
    return icon ? (prepareSVGIconSrc(this.sanitizer, icon) as string) : undefined
  })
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

  constructor() {
    // the button always reflects the committed locked state of the selected icon
    effect(() => {
      const icon = this.icon()
      this.lockedControl.setValue(icon ? (icon.locked ?? false) : false, { emitEvent: false })
    })

    // when the user flips the button, hand the new locked state to the parent
    this.lockedControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      const icon = this.icon()
      if (!icon || value == null || value === (icon.locked ?? false)) return // unchanged or already applied
      this.lockedChange.emit({ id: icon.id ?? '', prefix: icon.prefix ?? '', locked: value })
    })
  }
}
