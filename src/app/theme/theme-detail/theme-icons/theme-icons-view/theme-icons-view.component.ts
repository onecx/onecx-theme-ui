import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { catchError, finalize, Observable, of, Subscription } from 'rxjs'
import { TranslateModule } from '@ngx-translate/core'

import { MessageModule } from 'primeng/message'

import { AngularAcceleratorModule } from '@onecx/angular-accelerator'

import { Icon, IconListResponse, IconsInternalAPIService } from 'src/app/shared/generated'
import { Utils } from 'src/app/shared/utils'

import { ThemeIconListComponent } from '../theme-icon-list/theme-icon-list.component'

@Component({
  selector: 'app-theme-icons-view',
  standalone: true,
  imports: [AngularAcceleratorModule, MessageModule, ThemeIconListComponent, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icons-view.component.html',
  styleUrls: ['./theme-icons-view.component.scss']
})
export class ThemeIconsViewComponent {
  private readonly iconsApi = inject(IconsInternalAPIService)
  private readonly destroyRef = inject(DestroyRef)
  // signals
  public readonly themeName = input<string | undefined>()
  // true as soon as the user selected the tab: triggers loading the icons
  public readonly activated = input<boolean>(false)
  // the user with the ICONSET#EDIT permission switched to the iconset management view
  // an icon was changed elsewhere (e.g. locked); it replaces the icon with the same id
  public readonly updatedIcon = input<Icon | undefined>()
  public readonly iconFilterValue = input<string>('')
  public readonly manage = output<void>()
  // the user selected an icon in the list; the parent shows its details
  public readonly iconSelected = output<Icon | undefined>()
  // the icons of the theme were loaded (or reset); the parent passes the count to the detail pane
  public readonly iconsLoaded = output<number>()
  public readonly iconsDisplayed = output<number>()
  public readonly icons = signal<Icon[]>([])
  public readonly loading = signal(false)
  public readonly exceptionKey = signal<string | undefined>(undefined)
  // data
  private loadSubscription: Subscription | undefined

  constructor() {
    effect(() => {
      const name = this.themeName()
      if (this.activated() && name) this.loadIcons(name)
      else this.resetData()
    })
    effect(() => {
      const updated = this.updatedIcon()
      if (updated) this.icons.update((icons) => icons.map((icon) => (icon.id === updated.id ? updated : icon)))
    })
    effect(() => this.iconsLoaded.emit(this.icons().length))
  }

  /**
   * Loads all icons for the given theme (name = reference ID).
   * @param refId The theme name
   */
  private loadIcons(refId: string): void {
    // a second activation while the first request is still running replaces it
    this.loadSubscription?.unsubscribe()
    this.loading.set(true)
    this.exceptionKey.set(undefined)
    // the flat view shows all icons of the theme, therefore no criteria are set
    this.loadSubscription = this.iconsApi
      .findIconsByCriteria({ refId, iconCriteria: {} })
      .pipe(
        catchError((err): Observable<IconListResponse> => {
          this.exceptionKey.set('EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICON')
          console.error('findIconsByCriteria', err)
          return of({})
        }),
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((response) => this.icons.set(response.icons ?? []))
  }

  private resetData(): void {
    this.loadSubscription?.unsubscribe()
    this.icons.set([])
  }
}
