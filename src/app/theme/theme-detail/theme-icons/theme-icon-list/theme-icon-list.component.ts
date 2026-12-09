import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, OnInit } from '@angular/core'
import { DomSanitizer, SafeUrl } from '@angular/platform-browser'
import { TranslateModule } from '@ngx-translate/core'

import { MessageModule } from 'primeng/message'
import { PaginatorModule, PaginatorState } from 'primeng/paginator'
import { TooltipModule } from 'primeng/tooltip'

import { UserService } from '@onecx/angular-integration-interface'
import { AngularAcceleratorModule } from '@onecx/angular-accelerator'

import { Icon } from 'src/app/shared/generated'

import { prepareSVGIconSrc } from '../theme-icon.utils'
import { ThemeIconDetailComponent } from '../theme-icon-detail/theme-icon-detail.component'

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
  selector: 'app-theme-icon-list',
  standalone: true,
  imports: [
    MessageModule,
    PaginatorModule,
    TooltipModule,
    TranslateModule,
    AngularAcceleratorModule,
    // component
    ThemeIconDetailComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icon-list.component.html',
  styleUrls: ['./theme-icon-list.component.scss']
})
export class ThemeIconListComponent implements OnInit {
  private readonly userService = inject(UserService)
  private readonly sanitizer = inject(DomSanitizer)
  // signals
  public readonly icons = input<Icon[]>([])
  public readonly rows = signal(60)
  public readonly first = signal(0)
  public readonly isCurrentTheme = input.required<boolean>()
  public readonly hasViewPermission = signal(false)
  public readonly hasEditPermission = signal(false)
  // index of the selected icon inside icons() (-1 when none is selected)
  private readonly selectedIndex = signal(-1)
  // the selected icon, used to show its details
  public readonly selectedIcon = computed<Icon | undefined>(() => {
    const index = this.selectedIndex()
    return index >= 0 ? this.icons()[index] : undefined
  })
  // forwards the new locked state of the selected icon to the parent
  public readonly lockedChange = output<{ id: string; prefix: string; locked: boolean }>()

  public onLockedChange(locked: { id: string; prefix: string; locked: boolean }): void {
    this.lockedChange.emit(locked)
  }
  // only the icons of the current page are converted
  public readonly tiles = computed<IconTile[]>(() =>
    this.icons()
      .slice(this.first(), this.first() + this.rows())
      // the index is the position in the original list, so it is mapped before sorting
      .map((icon, i) => {
        const name = icon.name ?? ''
        return {
          index: this.first() + i,
          id: icon.id,
          name,
          label: name.slice(name.indexOf(':') + 1),
          locked: icon.locked === true,
          parent: icon.parent,
          src: prepareSVGIconSrc(this.sanitizer, icon)
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  )

  public async ngOnInit() {
    await this.initPermissions()
  }

  private async initPermissions(): Promise<void> {
    this.hasViewPermission.set(await this.userService.hasPermission('ICON#VIEW'))
    this.hasEditPermission.set(await this.userService.hasPermission('ICON#EDIT'))
  }

  public onPageChange(event: PaginatorState): void {
    this.first.set(event.first ?? 0)
    if (event.rows) this.rows.set(event.rows)
  }

  // the clicked tile selects the icon and shows its details
  public onIconClick(tile: IconTile): void {
    this.selectedIndex.set(this.selectedIndex() === tile.index ? -1 : tile.index)
  }

  // whether the tile of the given index is the selected one
  public isTileSelected(tile: IconTile): boolean {
    return this.selectedIndex() === tile.index
  }
}
