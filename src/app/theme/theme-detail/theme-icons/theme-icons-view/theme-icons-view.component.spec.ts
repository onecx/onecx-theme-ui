import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { TranslateModule } from '@ngx-translate/core'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { BehaviorSubject, of, Subject, throwError } from 'rxjs'

import { UserService } from '@onecx/angular-integration-interface'
import { provideAlwaysGrantPermissionChecker } from '@onecx/angular-utils'

import { IconsInternalAPIService } from 'src/app/shared/generated'

import { ThemeIconsViewComponent } from './theme-icons-view.component'

describe('ThemeIconsViewComponent', () => {
  let component: ThemeIconsViewComponent
  let fixture: ComponentFixture<ThemeIconsViewComponent>

  const iconsApiSpy = jasmine.createSpyObj<IconsInternalAPIService>('IconsInternalAPIService', [
    'findIconSetsByRefId',
    'uploadIconSet',
    'deleteIconSetByRefIdAndPrefix',
    'findIconsByCriteria',
    'updateIcon'
  ])
  // the tab is permission gated (ocxIfPermission), which needs a UserService with hasPermission;
  // lang$ feeds the accelerator's factories (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    hasPermission: jasmine.createSpy('hasPermission').and.resolveTo(true),
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService
  const icons = [
    { id: 'i2', name: 'mdi:abacus', type: 'SVG', body: '<path d="M1 1"/>' },
    { id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' }
  ]

  async function initTestComponent(): Promise<void> {
    fixture = TestBed.createComponent(ThemeIconsViewComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  async function activate(name = 'theme'): Promise<void> {
    fixture.componentRef.setInput('themeName', name)
    fixture.componentRef.setInput('activated', true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconsViewComponent,
        // TranslateModule.forRoot() is needed here (not just in the component's providers below): Angular
        // flattens every imported NgModule's providers into the root injector, where the accelerator's
        // eager TranslationConnectionService initializer resolves its TranslateService (-> TranslateStore)
        TranslateModule.forRoot(),
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      // grant everything (the permission directive prefers the HAS_PERMISSION_CHECKER token)
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideAlwaysGrantPermissionChecker(),
        { provide: UserService, useValue: userServiceSpy }
      ]
    })
      .overrideComponent(ThemeIconsViewComponent, {
        add: {
          providers: [
            // the accelerator's factories (DynamicLocaleId, app initializer) resolve the component-level
            // UserService first, so give it the same mock as at the root
            { provide: UserService, useValue: userServiceSpy },
            { provide: IconsInternalAPIService, useValue: iconsApiSpy }
          ]
        }
      })
      .compileComponents()
  })

  beforeEach(async () => {
    spyOn(console, 'error')
    iconsApiSpy.findIconSetsByRefId.calls.reset()
    iconsApiSpy.uploadIconSet.calls.reset()
    iconsApiSpy.deleteIconSetByRefIdAndPrefix.calls.reset()
    iconsApiSpy.findIconsByCriteria.calls.reset()
    iconsApiSpy.updateIcon.calls.reset()
    iconsApiSpy.findIconsByCriteria.and.returnValue(of({ icons }) as any)
    iconsApiSpy.updateIcon.and.returnValue(of({}) as any)

    await initTestComponent()
  })

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector)
  }

  it('should not load icons when the tab is not activated', async () => {
    expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
  })

  it('should not load icons when no theme name is given', async () => {
    await activate('')

    expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
  })

  it('should replace the icon with the same id when an updated icon is given', async () => {
    await activate()

    fixture.componentRef.setInput('updatedIcon', { ...icons[1], locked: true })
    fixture.detectChanges()

    expect(component.icons()[1].locked).toBeTrue()
    expect(component.icons()[0]).toEqual(icons[0])
  })

  it('should load all icons of the theme without criteria when the tab is activated', async () => {
    await activate()

    expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledOnceWith({ refId: 'theme', iconCriteria: {} })
    expect(component.icons()).toEqual(icons)
  })

  it('should display the icons sorted by name', async () => {
    await activate()

    const items = fixture.nativeElement.querySelectorAll('[id^="th_detail_icons_list_item_"]')
    expect(items).toHaveSize(2)
    expect(items[0].textContent.trim()).toBe('abacus')
    expect(items[1].textContent.trim()).toBe('home')
  })

  it('should display a hint when there are no icons', async () => {
    iconsApiSpy.findIconsByCriteria.and.returnValue(of({}) as any)

    await activate()

    expect(query('#th_detail_icons_view_no_data_message')).toBeTruthy()
  })

  it('should display the loading message while the icons are loading', async () => {
    // keep the request pending until the test emits: the spy's default `of()` would deliver
    // synchronously, leaving no window to observe the loading state. The Subject serves as both
    // the returned observable and the test's emission handle (next/complete below)
    const load$ = new Subject<{ icons: typeof icons }>()
    iconsApiSpy.findIconsByCriteria.and.returnValue(
      load$ as unknown as ReturnType<IconsInternalAPIService['findIconsByCriteria']>
    )

    await activate()
    fixture.detectChanges()
    expect(query('#th_detail_icons_view_loading')).toBeTruthy()

    load$.next({ icons })
    load$.complete()
    await fixture.whenStable()
    fixture.detectChanges()
    expect(query('#th_detail_icons_view_loading')).toBeNull()
  })

  it('should set exceptionKey and display the error when loading fails', async () => {
    iconsApiSpy.findIconsByCriteria.and.returnValue(throwError(() => ({ status: 404 })))

    await activate()

    expect(component.exceptionKey()).toBe('EXCEPTIONS.HTTP_STATUS_404.ICON')
    expect(query('#th_detail_icons_view_error_message')).toBeTruthy()
  })

  it('should clear the icons when the tab is deactivated', async () => {
    await activate()

    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()

    expect(component.icons()).toEqual([])
  })

  it('should forward the icon selected in the list', async () => {
    const spy = jasmine.createSpy()
    const sub = component.iconSelected.subscribe(spy)
    await activate()

    ;(fixture.nativeElement.querySelector('#th_detail_icons_list_item_i1') as HTMLElement).click()

    expect(spy).toHaveBeenCalledWith(icons[1])
    sub.unsubscribe()
  })
})
