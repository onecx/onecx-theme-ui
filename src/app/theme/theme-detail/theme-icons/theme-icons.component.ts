import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core'
import { TranslateModule } from '@ngx-translate/core'

import { ButtonModule } from 'primeng/button'
import { FloatLabelModule } from 'primeng/floatlabel'
import { InputGroupModule } from 'primeng/inputgroup'
import { InputGroupAddonModule } from 'primeng/inputgroupaddon'
import { InputTextModule } from 'primeng/inputtext'
import { TooltipModule } from 'primeng/tooltip'

import { AngularAcceleratorModule } from '@onecx/angular-accelerator'
import { PortalMessageService } from '@onecx/angular-integration-interface'

import { Icon, IconsInternalAPIService } from 'src/app/shared/generated'
import { Utils } from 'src/app/shared/utils'

import { ThemeIconDetailComponent } from './theme-icon-detail/theme-icon-detail.component'
import { ThemeIconsAdminComponent } from './theme-icons-admin/theme-icons-admin.component'
import { ThemeIconsViewComponent } from './theme-icons-view/theme-icons-view.component'

/**
 * The icons tab of the theme detail: orchestrates the two views of the icons.
 * All users see the flat list of the icons of the theme (ThemeIconsViewComponent),
 * users with the ICONSET#EDIT permission can switch to the iconset management view
 * (ThemeIconsAdminComponent) and back. No state is kept between the views.
 * The right side shows the mode button, the details of the icon selected and the filter.
 */
@Component({
  selector: 'app-theme-icons',
  standalone: true,
  imports: [
    AngularAcceleratorModule,
    ButtonModule,
    FloatLabelModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    ThemeIconDetailComponent,
    ThemeIconsAdminComponent,
    ThemeIconsViewComponent,
    TooltipModule,
    TranslateModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icons.component.html'
})
export class ThemeIconsComponent {
  private readonly iconsApi = inject(IconsInternalAPIService)
  private readonly msgService = inject(PortalMessageService)
  // signals
  public readonly themeName = input<string | undefined>()
  public readonly isCurrentTheme = input.required<boolean>()
  // true as soon as the user selected the tab
  public readonly activated = input<boolean>(false)
  // the management view is only shown while the user switched to it, it is never persisted
  public readonly adminView = signal(false)
  // the icon selected in one of the lists, shown in the detail pane
  public readonly selectedIcon = signal<Icon | undefined>(undefined)
  // the number of icons available in the current view, shown as a hint in the detail pane
  public readonly iconCount = signal(0) // total icons
  public readonly tileCount = signal(0) // filtered icons
  public readonly iconFilterValue = signal('')
  // the last persisted icon; the lists patch it into their data so the tiles show the new state
  public readonly updatedIcon = signal<Icon | undefined>(undefined)

  constructor() {
    // re-entering the tab always starts with the flat view and no selection
    effect(() => {
      if (!this.activated() || !this.themeName()) {
        this.adminView.set(false)
        this.selectedIcon.set(undefined)
        this.updatedIcon.set(undefined)
      }
    })
  }

  // the user switched the mode; the detail pane closes because the lists are rebuilt
  public switchMode(admin: boolean): void {
    this.adminView.set(admin)
    this.selectedIcon.set(undefined)
    this.updatedIcon.set(undefined)
  }

  // a list reported the icon the user selected (undefined when the selection is cleared)
  public onIconSelected(icon: Icon | undefined): void {
    this.selectedIcon.set(icon)
  }

  // the user toggled the locked state of the selected icon; only the locked field is sent
  public onLockedChange(change: { id: string; prefix: string; locked: boolean }): void {
    const refId = this.themeName()
    if (!refId) return
    this.iconsApi.updateIcon({ refId, id: change.id, updateIcon: { locked: change.locked } }).subscribe({
      next: () => {
        this.msgService.success({ summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_OK' })
        const selected = this.selectedIcon()
        if (selected?.id === change.id) {
          const updated = { ...selected, locked: change.locked }
          this.selectedIcon.set(updated)
          this.updatedIcon.set(updated)
        }
      },
      error: (err) => {
        console.error('updateIcon', err)
        this.msgService.error({
          summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_NOK',
          detailKey: 'EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICON'
        })
      }
    })
  }

  public onIconFilter(val: string) {
    this.iconFilterValue.set(val)
  }
}
