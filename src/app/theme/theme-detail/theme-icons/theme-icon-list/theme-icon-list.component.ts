import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  OnInit,
  effect
} from '@angular/core'
import { DomSanitizer } from '@angular/platform-browser'
import { TranslateModule } from '@ngx-translate/core'

import { MessageModule } from 'primeng/message'
import { PaginatorModule, PaginatorState } from 'primeng/paginator'
import { TooltipModule } from 'primeng/tooltip'

import { UserService } from '@onecx/angular-integration-interface'
import { AngularAcceleratorModule } from '@onecx/angular-accelerator'

import { Icon } from 'src/app/shared/generated'

import { prepareSVGIconSrc } from '../theme-icon.utils'
import type { IconTile } from '../theme-icon-detail/theme-icon-detail.component'

@Component({
  selector: 'app-theme-icon-list',
  standalone: true,
  imports: [MessageModule, PaginatorModule, TooltipModule, TranslateModule, AngularAcceleratorModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icon-list.component.html',
  styleUrls: ['./theme-icon-list.component.scss']
})
export class ThemeIconListComponent implements OnInit {
  private readonly userService = inject(UserService)
  private readonly sanitizer = inject(DomSanitizer)
  // signals
  public readonly icons = input<Icon[]>([])
  public readonly iconFilterValue = input<string>('')
  public readonly rows = signal(100)
  public readonly first = signal(0)
  public readonly hasViewPermission = signal(false)
  public readonly hasEditPermission = signal(false)
  // the selected icon; the selection is cleared when the icon is filtered away
  private readonly selectedIcon = signal<Icon | undefined>(undefined)
  // the selected icon is shown by the detail pane of the parent (theme-icons)
  public readonly iconSelected = output<Icon | undefined>()
  public readonly manageIcons = output<void>()
  public readonly iconsDisplayed = output<number>()

  // the filtered icons, sorted by name; the paginator pages through them
  public readonly filteredIcons = computed<Icon[]>(() => {
    const filter = this.iconFilterValue().toLowerCase()
    // slice first: sort mutates the array, the input belongs to the parent
    return this.icons()
      .slice()
      .filter((icon) => (icon.name ?? '').toLowerCase().includes(filter))
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
  })

  // only the icons of the current page are converted
  public readonly tiles = computed<IconTile[]>(() =>
    this.filteredIcons()
      .slice(this.first(), this.first() + this.rows())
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
  )

  // the paginator pages through the filtered icons, so the page is reset when the filter changes
  constructor() {
    effect(() => {
      this.iconFilterValue()
      this.first.set(0)
    })
    effect(() => {
      this.iconsDisplayed.emit(this.filteredIcons().length)
      const selected = this.selectedIcon()
      if (selected && !this.filteredIcons().some((icon) => (icon.name ?? '') === (selected.name ?? ''))) {
        this.selectedIcon.set(undefined)
        this.iconSelected.emit(undefined)
      }
    })
  }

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

  // the clicked tile selects the icon (or deselects it) and forwards the selection to the parent
  public onIconClick(tile: IconTile): void {
    const icon = this.filteredIcons()[tile.index]
    const deselect = this.selectedIcon() === icon
    this.selectedIcon.set(deselect ? undefined : icon)
    this.iconSelected.emit(deselect ? undefined : icon)
  }

  // whether the tile of the given icon is the selected one
  public isTileSelected(tile: IconTile): boolean {
    return this.selectedIcon()?.name === tile.name
  }
}
