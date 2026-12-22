import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop'
import { ActivatedRoute, Router, RouterModule } from '@angular/router'
import { TranslateModule, TranslateService } from '@ngx-translate/core'
import { BehaviorSubject, catchError, finalize, map, Observable, of, Subject, switchMap } from 'rxjs'

import { ButtonModule } from 'primeng/button'
import { CardModule } from 'primeng/card'
import { FloatLabelModule } from 'primeng/floatlabel'
import { InputGroupModule } from 'primeng/inputgroup'
import { InputGroupAddonModule } from 'primeng/inputgroupaddon'
import { InputTextModule } from 'primeng/inputtext'
import { MessageModule } from 'primeng/message'
import { TooltipModule } from 'primeng/tooltip'

import {
  Action,
  AngularAcceleratorModule,
  RowListGridData,
  DataSortDirection,
  DataTableColumn,
  ColumnType
} from '@onecx/angular-accelerator'
import { PortalPageComponent } from '@onecx/angular-utils'

import { Utils, LogoRefType } from 'src/app/shared/utils'
import { ImagesInternalAPIService, Theme, ThemesAPIService } from 'src/app/shared/generated'
import { ThemeColorBoxComponent } from 'src/app/shared/theme-color-box/theme-color-box.component'
import { ImageContainerComponent } from 'src/app/shared/image-container/image-container.component'

import { ThemeCreateComponent } from '../theme-create/theme-create.component'
import { ThemeImportComponent } from '../theme-import/theme-import.component'

@Component({
  standalone: true,
  imports: [
    AngularAcceleratorModule,
    ButtonModule,
    CardModule,
    FloatLabelModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    MessageModule,
    RouterModule,
    TooltipModule,
    TranslateModule,
    PortalPageComponent,
    ThemeCreateComponent,
    ThemeImportComponent,
    ThemeColorBoxComponent,
    ImageContainerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-search.component.html',
  styleUrl: './theme-search.component.scss'
})
export class ThemeSearchComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly themeApi = inject(ThemesAPIService)
  private readonly translate = inject(TranslateService)
  private readonly imageApi = inject(ImagesInternalAPIService)
  // signals
  public readonly themeImportVisible = signal(false)
  public readonly themeCreateVisible = signal(false)
  public readonly themeImported = signal(false)
  // data
  private readonly dataSubject$ = new BehaviorSubject<RowListGridData[]>([])
  public data$: Observable<RowListGridData[]> = this.dataSubject$.asObservable()
  public readonly data = toSignal(this.data$, { initialValue: [] as RowListGridData[] })
  private readonly loadTrigger$ = new Subject<void>()
  public readonly filteredData = signal<RowListGridData[] | undefined>(undefined)
  // dialog
  public readonly loading = signal(false)
  public readonly exceptionKey = signal<string | undefined>(undefined)
  public readonly actions$: Observable<Action[]> = this.translate
    .get(['ACTIONS.CREATE.THEME', 'ACTIONS.CREATE.THEME.TOOLTIP', 'ACTIONS.IMPORT.LABEL', 'ACTIONS.IMPORT.TOOLTIP'])
    .pipe(
      map((data) => [
        {
          label: data['ACTIONS.CREATE.THEME'],
          title: data['ACTIONS.CREATE.THEME.TOOLTIP'],
          actionCallback: () => this.themeCreateVisible.set(true),
          permission: 'THEME#CREATE',
          icon: 'pi pi-plus',
          show: 'always'
        },
        {
          label: data['ACTIONS.IMPORT.LABEL'],
          title: data['ACTIONS.IMPORT.TOOLTIP'],
          actionCallback: () => this.onImportThemeClick(),
          permission: 'THEME#IMPORT',
          icon: 'pi pi-upload',
          show: 'always'
        }
      ])
    )
  public readonly actions = toSignal(this.actions$, { initialValue: [] as Action[] })
  public globalFilterValue = ''
  public sortColumns = this.prepareSortColumns()
  public sortColumnKeys = this.sortColumns.map((c) => c.id)
  public sortDirection: DataSortDirection = DataSortDirection.ASCENDING
  public sortField = 'displayName'
  public Utils = Utils
  // image
  public imageBasePath = this.imageApi.configuration.basePath
  public LogoRefType = LogoRefType

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap(() => {
          this.loading.set(true)
          this.exceptionKey.set(undefined)
          return this.themeApi.searchThemes({ searchThemeRequest: {} }).pipe(
            map((data): RowListGridData[] => {
              const themes = data?.stream ?? []
              themes.sort(Utils.sortByDisplayName)
              return themes as unknown[] as RowListGridData[]
            }),
            catchError((err): Observable<RowListGridData[]> => {
              this.exceptionKey.set('EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.THEME')
              console.error('searchThemes', err)
              return of([])
            }),
            finalize(() => this.loading.set(false))
          )
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((data) => this.dataSubject$.next(data))

    effect(() => {
      if (this.themeImported()) {
        this.loadThemes()
      }
    })
  }

  ngOnInit(): void {
    this.loadThemes()
  }

  public loadThemes(): void {
    this.loadTrigger$.next()
  }

  public convertToThemes(data?: RowListGridData[]): Theme[] | undefined {
    if (!data) return undefined
    return data as unknown[] as Theme[]
  }

  private prepareSortColumns(): DataTableColumn[] {
    return [
      {
        columnType: ColumnType.STRING,
        nameKey: 'THEME.NAME',
        id: 'name',
        sortable: true
      },
      {
        columnType: ColumnType.STRING,
        nameKey: 'THEME.DISPLAY_NAME',
        id: 'displayName',
        sortable: true
      },
      {
        columnType: ColumnType.STRING,
        nameKey: 'INTERNAL.CREATION_DATE',
        id: 'creationDate',
        sortable: true
      }
    ]
  }

  /**
   * FILTER & SORT Events
   */
  public onGlobalFilter(value?: string, data?: RowListGridData[]): void {
    if (!data) return
    this.globalFilterValue = value ?? ''
    if (this.globalFilterValue === '') this.filteredData.set(undefined)
    else {
      this.filteredData.set(
        data?.filter(
          (row) =>
            row['name']?.toString().toLowerCase().includes(this.globalFilterValue.toLowerCase()) ||
            row['displayName']?.toString().toLowerCase().includes(this.globalFilterValue.toLowerCase())
        )
      )
    }
  }

  public onClearGlobalFilter(): void {
    this.globalFilterValue = ''
    this.filteredData.set(undefined)
  }

  public onSortChange(event: { sortColumn: string; sortDirection: DataSortDirection }): void {
    this.sortField = event.sortColumn
    this.sortDirection = event.sortDirection
  }

  public onImportThemeClick(): void {
    this.themeImportVisible.set(true)
  }

  public onThemeCreation(theme: Theme | undefined): void {
    if (theme) {
      this.router.navigate(['./' + theme.name], { relativeTo: this.route }).catch((err) => console.error(err))
    }
  }
}
