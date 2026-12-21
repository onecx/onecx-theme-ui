import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateService } from '@ngx-translate/core'
import { BehaviorSubject, of, Subject, throwError } from 'rxjs'

import { IconService, PortalMessageService, UserService } from '@onecx/angular-integration-interface'
import { provideTranslateTestingService } from '@onecx/angular-testing'
import { provideAlwaysGrantPermissionChecker } from '@onecx/angular-utils'

import { IconsInternalAPIService } from 'src/app/shared/generated'
import { ThemeIconsAdminComponent } from './theme-icons-admin/theme-icons-admin.component'
import { ThemeIconsViewComponent } from './theme-icons-view/theme-icons-view.component'
import { ThemeIconsComponent } from './theme-icons.component'

describe('ThemeIconsComponent', () => {
  let component: ThemeIconsComponent
  let fixture: ComponentFixture<ThemeIconsComponent>

  const iconsApiSpy = jasmine.createSpyObj<IconsInternalAPIService>('IconsInternalAPIService', [
    'findIconSetsByRefId',
    'uploadIconSet',
    'deleteIconSetByRefIdAndPrefix',
    'findIconsByCriteria',
    'updateIcon'
  ])
  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])
  const userServiceSpy = {
    hasPermission: jasmine.createSpy('hasPermission').and.resolveTo(true),
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService
  const iconServiceSpy = jasmine.createSpyObj<IconService>('IconService', ['requestIconClass'])
  const icons = [{ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' }]

  // the permission checks of *ocxIfPermission resolve in a later task than whenStable observes
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 50))
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ThemeIconsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideAlwaysGrantPermissionChecker(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }),
        { provide: UserService, useValue: userServiceSpy },
        { provide: IconService, useValue: iconServiceSpy }
      ]
    })
      .overrideComponent(ThemeIconsComponent, {
        add: {
          providers: [
            { provide: UserService, useValue: userServiceSpy },
            { provide: IconsInternalAPIService, useValue: iconsApiSpy },
            { provide: PortalMessageService, useValue: msgServiceSpy },
            { provide: IconService, useValue: iconServiceSpy }
          ]
        }
      })
      .compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
    iconServiceSpy.requestIconClass.calls.reset()
    iconServiceSpy.requestIconClass.and.returnValue('')
    iconsApiSpy.findIconsByCriteria.calls.reset()
    iconsApiSpy.findIconSetsByRefId.calls.reset()
    iconsApiSpy.updateIcon.calls.reset()
    msgServiceSpy.success.calls.reset()
    msgServiceSpy.error.calls.reset()
    iconsApiSpy.findIconsByCriteria.and.returnValue(of({ icons }) as any)
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets: [] }) as any)
    iconsApiSpy.updateIcon.and.returnValue(of({}) as any)

    spyOn(console, 'error')

    fixture = TestBed.createComponent(ThemeIconsComponent)
    component = fixture.componentInstance
    fixture.componentRef.setInput('isCurrentTheme', false)
    fixture.detectChanges()
  })

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector)
  }

  function modeChild(): HTMLElement | null {
    return fixture.nativeElement.querySelector('app-theme-icons-view, app-theme-icons-admin')
  }

  function modeChildInstance(): ThemeIconsViewComponent | ThemeIconsAdminComponent {
    return fixture.debugElement.query(
      (de) =>
        de.componentInstance instanceof ThemeIconsAdminComponent ||
        de.componentInstance instanceof ThemeIconsViewComponent
    ).componentInstance as ThemeIconsViewComponent | ThemeIconsAdminComponent
  }

  async function activate(): Promise<void> {
    fixture.componentRef.setInput('themeName', 'theme')
    fixture.componentRef.setInput('activated', true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  it('should show the flat view by default', async () => {
    await activate()

    expect(component.adminView()).toBeFalse()
    expect(modeChild()?.tagName.toLowerCase()).toBe('app-theme-icons-view')
  })

  it('should switch to the admin view when the manage button is clicked', async () => {
    await activate()
    await settle()

    const button = query('#th_detail_icons_view_manage button') as HTMLElement
    button.click()
    fixture.detectChanges()

    expect(component.adminView()).toBeTrue()
    expect(modeChild()?.tagName.toLowerCase()).toBe('app-theme-icons-admin')
  })

  it('should switch back to the flat view when the back button is clicked', async () => {
    await activate()
    component.adminView.set(true)
    fixture.detectChanges()
    await settle()

    const button = query('#th_detail_icons_admin_back button') as HTMLElement
    button.click()
    fixture.detectChanges()

    expect(component.adminView()).toBeFalse()
    expect(modeChild()?.tagName.toLowerCase()).toBe('app-theme-icons-view')
  })

  it('should reset to the flat view when the tab is deactivated', async () => {
    await activate()
    component.adminView.set(true)
    fixture.detectChanges()

    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()

    expect(component.adminView()).toBeFalse()
  })

  it('should reset to the flat view when the theme name is removed', async () => {
    await activate()
    component.adminView.set(true)
    fixture.detectChanges()

    fixture.componentRef.setInput('themeName', undefined)
    fixture.detectChanges()

    expect(component.adminView()).toBeFalse()
  })

  it('should show the details of the icon selected in the view list', async () => {
    await activate()
    await settle()
    // the list renders its tiles only after its own permission check resolved
    await settle()

    ;(query('#th_detail_icons_list_item_i1') as HTMLElement).click()
    fixture.detectChanges()

    expect(query('#th_detail_icon_detail')).toBeTruthy()
    expect(query('.th-icon-detail-header')?.textContent).toContain('mdi:home')
  })

  it('should track the number of loaded and displayed icons', async () => {
    await activate()

    expect(component.iconCount()).toBe(icons.length)
    expect(component.tileCount()).toBe(icons.length)
    expect(query('#th_detail_icon_detail_hint')?.classList.contains('hidden')).toBeFalse()

    // typing into the filter narrows the displayed icons, the total count stays
    const filterInput = query('#th_search_filter') as HTMLInputElement
    filterInput.value = 'nothing'
    filterInput.dispatchEvent(new Event('input'))
    await settle()

    expect(component.iconCount()).toBe(icons.length)
    expect(component.tileCount()).toBe(0)

    iconsApiSpy.findIconsByCriteria.and.returnValue(of({ icons: [] }) as any)
    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()
    fixture.componentRef.setInput('activated', true)
    fixture.detectChanges()
    await settle()

    expect(component.iconCount()).toBe(0)
    expect(query('#th_detail_icon_detail_hint')?.classList.contains('hidden')).toBeTrue()
  })

  it('should forward the selection of the admin list to the detail pane', async () => {
    await activate()
    component.switchMode(true)
    fixture.detectChanges()

    const admin = modeChildInstance() as ThemeIconsAdminComponent
    admin.iconSelected.emit(icons[0])
    fixture.detectChanges()

    expect(component.selectedIcon()).toEqual(icons[0])
  })

  it('should clear the selected icon when the tab is deactivated', async () => {
    await activate()
    await settle()
    ;(query('#th_detail_icons_list_item_i1') as HTMLElement).click()
    fixture.detectChanges()
    expect(component.selectedIcon()).toEqual(icons[0])

    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()

    expect(component.selectedIcon()).toBeUndefined()
  })

  it('should clear the selection when the mode is switched', async () => {
    await activate()
    component.selectedIcon.set(icons[0])

    component.switchMode(true)
    fixture.detectChanges()

    expect(component.adminView()).toBeTrue()
    expect(component.selectedIcon()).toBeUndefined()
  })

  describe('onLockedChange', () => {
    it('should update the icon and refresh the detail pane on success', async () => {
      await activate()
      component.selectedIcon.set({ ...icons[0], locked: false })

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(iconsApiSpy.updateIcon).toHaveBeenCalledOnceWith({
        refId: 'theme',
        id: 'i1',
        updateIcon: { locked: true }
      })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_OK' })
      expect(component.selectedIcon()?.locked).toBeTrue()
    })

    it('should publish the updated icon so the lists can show the new state', async () => {
      await activate()
      component.selectedIcon.set({ ...icons[0], locked: false })

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(component.updatedIcon()).toEqual({ ...icons[0], locked: true })
    })

    it('should not touch the detail pane when another icon is selected', async () => {
      await activate()
      const other = { id: 'i2', name: 'mdi:abacus', type: 'SVG', body: '<path d="M1 1"/>' }
      component.selectedIcon.set(other)
      const pending = new Subject<void>()
      iconsApiSpy.updateIcon.and.returnValue(pending as any)

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })
      pending.next() // the update succeeds while the pane shows a different icon
      pending.complete()

      expect(iconsApiSpy.updateIcon).toHaveBeenCalled()
      expect(msgServiceSpy.success).toHaveBeenCalled()
      expect(component.selectedIcon()).toBe(other)
    })

    it('should report an error when the update fails', async () => {
      await activate()
      iconsApiSpy.updateIcon.and.returnValue(throwError(() => ({ status: 500 })))

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(msgServiceSpy.error).toHaveBeenCalledWith({
        summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_NOK',
        detailKey: 'EXCEPTIONS.HTTP_STATUS_500.ICON'
      })
      expect(console.error).toHaveBeenCalledWith('updateIcon', { status: 500 })
    })

    it('should not call the api when no theme name is given', async () => {
      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(iconsApiSpy.updateIcon).not.toHaveBeenCalled()
    })
  })
})
