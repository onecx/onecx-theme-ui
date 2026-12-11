import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { TranslateModule } from '@ngx-translate/core'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { BehaviorSubject, of, throwError } from 'rxjs'

import { IconService, PortalMessageService, UserService } from '@onecx/angular-integration-interface'

import { IconsInternalAPIService } from 'src/app/shared/generated'

import { ThemeIconsAdminComponent } from './theme-icons-admin.component'

describe('ThemeIconsAdminComponent', () => {
  let component: ThemeIconsAdminComponent
  let fixture: ComponentFixture<ThemeIconsAdminComponent>

  const iconsApiSpy = jasmine.createSpyObj<IconsInternalAPIService>('IconsInternalAPIService', [
    'findIconSetsByRefId',
    'uploadIconSet',
    'deleteIconSetByRefIdAndPrefix',
    'findIconsByCriteria',
    'updateIcon'
  ])
  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])
  // the detail pane of the icon list previews the css icon class via the IconService
  const iconServiceSpy = jasmine.createSpyObj<IconService>('IconService', ['requestIconClass'])
  // the icons tab is permission gated (ocxIfPermission), which needs a UserService with hasPermission;
  // lang$ feeds the accelerator's factories (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    hasPermission: jasmine.createSpy('hasPermission').and.resolveTo(true),
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService
  const iconSets = [
    { refId: 'theme', prefix: 'mdi', name: 'Material Design Icons', version: '7.4.47' },
    { refId: 'theme', prefix: 'fa', name: 'Font Awesome', version: '6.0.0' }
  ]
  const icons = [
    { id: 'i1', name: 'mdi:home', body: '<path d="M0 0"/>' },
    { id: 'i2', name: 'mdi:abacus', body: '<path d="M1 1"/>' }
  ]

  async function initTestComponent(): Promise<void> {
    fixture = TestBed.createComponent(ThemeIconsAdminComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  // the *ocxIfPermission directives resolve their permission asynchronously, so wait for stability
  // before asserting on permission gated elements
  async function activate(name = 'theme'): Promise<void> {
    fixture.componentRef.setInput('themeName', name)
    fixture.componentRef.setInput('activated', true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  async function selectFile(file?: File): Promise<HTMLInputElement> {
    const input = fixture.nativeElement.querySelector('#th_detail_icons_upload_input') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: file ? [file] : [], configurable: true })
    input.dispatchEvent(new Event('change'))
    await fixture.whenStable()
    fixture.detectChanges()
    return input
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconsAdminComponent,
        // TranslateModule.forRoot() is needed here (not just in the component's providers below): Angular
        // flattens every imported NgModule's providers into the root injector, where the accelerator's
        // eager TranslationConnectionService initializer resolves its TranslateService (-> TranslateStore)
        TranslateModule.forRoot(),
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      // the template is gated by *ocxIfPermission; grant everything (the directive prefers the
      // HAS_PERMISSION_CHECKER token over UserService)
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: UserService, useValue: userServiceSpy },
        { provide: IconService, useValue: iconServiceSpy }
      ]
    })
      .overrideComponent(ThemeIconsAdminComponent, {
        add: {
          providers: [
            // the accelerator's factories (DynamicLocaleId, app initializer) resolve the component-level
            // UserService first, so give it the same mock as at the root
            { provide: UserService, useValue: userServiceSpy },
            { provide: IconsInternalAPIService, useValue: iconsApiSpy },
            { provide: PortalMessageService, useValue: msgServiceSpy },
            { provide: IconService, useValue: iconServiceSpy }
          ]
        }
      })
      .compileComponents()
  })

  beforeEach(async () => {
    spyOn(console, 'error')
    iconServiceSpy.requestIconClass.calls.reset()
    iconServiceSpy.requestIconClass.and.returnValue('')
    iconsApiSpy.findIconSetsByRefId.calls.reset()
    iconsApiSpy.uploadIconSet.calls.reset()
    iconsApiSpy.deleteIconSetByRefIdAndPrefix.calls.reset()
    iconsApiSpy.findIconsByCriteria.calls.reset()
    iconsApiSpy.updateIcon.calls.reset()
    msgServiceSpy.success.calls.reset()
    msgServiceSpy.error.calls.reset()
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets }) as any)
    iconsApiSpy.uploadIconSet.and.returnValue(of({}) as any)
    iconsApiSpy.deleteIconSetByRefIdAndPrefix.and.returnValue(of({}) as any)
    iconsApiSpy.findIconsByCriteria.and.returnValue(of({ icons }) as any)
    iconsApiSpy.updateIcon.and.returnValue(of({}) as any)

    await initTestComponent()
  })

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector)
  }

  async function openPanel(prefix: string): Promise<void> {
    // click the clickable accordion header that contains the iconset name
    const name = query('#th_detail_icons_header_' + prefix + '_name')!
    ;(name.closest('p-accordion-header') as HTMLElement).click()
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  it('should not load iconsets when the tab is not activated', async () => {
    expect(iconsApiSpy.findIconSetsByRefId).not.toHaveBeenCalled()
  })

  it('should not load iconsets when no theme name is given', async () => {
    await activate('')

    expect(iconsApiSpy.findIconSetsByRefId).not.toHaveBeenCalled()
  })

  it('should load iconsets when the tab is activated', async () => {
    await activate()

    expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    expect(component.iconSets()).toEqual(iconSets)
  })

  it('should sort the iconsets by name and treat a missing name as empty', async () => {
    // an iconset without a name is treated as the empty string, so it sorts first (two nameless to hit both sides of the comparator)
    iconsApiSpy.findIconSetsByRefId.and.returnValue(
      of({ iconSets: [{ prefix: 'z1' }, { prefix: 'z2' }, { prefix: 'a', name: 'Alpha' }] } as any)
    )

    await activate()

    expect(component.iconSets().map((s) => s.prefix)).toEqual(['z1', 'z2', 'a'])
  })

  it('should use an empty list when the response contains no iconsets', async () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({}) as any)

    await activate()

    expect(component.iconSets()).toEqual([])
  })

  it('should sort the iconsets by name when they all have one', async () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(
      of({
        iconSets: [
          { prefix: 'z', name: 'Zeta' },
          { prefix: 'a', name: 'Alpha' },
          { prefix: 'm', name: 'Mid' }
        ]
      } as any)
    )

    await activate()

    expect(component.iconSets().map((is) => is.name)).toEqual(['Alpha', 'Mid', 'Zeta'])
  })

  it('should display prefix, name and version of each iconset in the panel header', async () => {
    await activate()

    expect(query('#th_detail_icons_header_mdi_name')?.textContent?.trim()).toBe('Material Design Icons')
    expect(query('#th_detail_icons_header_mdi_version')?.textContent?.trim()).toBe('Version: 7.4.47')
    expect(query('#th_detail_icons_action_delete_mdi')).toBeTruthy()
    expect(query('#th_detail_icons_header_fa_name')?.textContent?.trim()).toBe('Font Awesome')
  })

  it('should display a hint when there are no iconsets', async () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets: [] }) as any)

    await activate()

    expect(query('#th_detail_icons_no_data_message')).toBeTruthy()
  })

  it('should set exceptionKey and display the error when loading fails', async () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(throwError(() => ({ status: 404 })))

    await activate()

    expect(component.exceptionKey()).toBe('EXCEPTIONS.HTTP_STATUS_404.ICONSETS')
    expect(query('#th_detail_icons_error_message')).toBeTruthy()
  })

  it('should clear all data when the tab is deactivated', async () => {
    await activate()
    await openPanel('mdi')

    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()

    expect(component.iconSets()).toEqual([])
    expect(component.openPanels()).toEqual([])
    expect(component.iconsByPrefix()).toEqual({})
  })

  describe('icons of an iconset', async () => {
    it('should update the loaded icon of its prefix when an updated icon is given', async () => {
      await activate()
      await openPanel('mdi')

      fixture.componentRef.setInput('updatedIcon', { ...icons[0], prefix: 'mdi', locked: true })
      fixture.detectChanges()

      expect(component.iconsByPrefix()['mdi'][0].locked).toBeTrue()
      expect(component.iconsByPrefix()['mdi'][1].id).toBe('i2')
    })

    it('should ignore an updated icon when its prefix is not loaded', async () => {
      await activate()

      fixture.componentRef.setInput('updatedIcon', { ...icons[0], prefix: 'mdi', locked: true })
      fixture.detectChanges()

      expect(component.iconsByPrefix()).toEqual({})
    })

    it('should ignore an updated icon without prefix', async () => {
      await activate()
      await openPanel('mdi')

      fixture.componentRef.setInput('updatedIcon', { ...icons[0], locked: true })
      fixture.detectChanges()

      expect(component.iconsByPrefix()['mdi'][0].locked).toBeUndefined()
    })

    it('should not load icons before a panel is opened', async () => {
      await activate()

      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })

    it('should load and display the icons when a panel is opened', async () => {
      await activate()

      await openPanel('mdi')

      expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledOnceWith({
        refId: 'theme',
        iconCriteria: { prefix: 'mdi' }
      })
      expect(component.openPanels()).toEqual(['mdi'])
      expect(fixture.nativeElement.querySelectorAll('app-theme-icon-list img')).toHaveSize(2)
    })

    it('should emit the number of loaded icons for the detail pane hint', async () => {
      await activate()
      const spy = jasmine.createSpy()
      component.iconsLoaded.subscribe(spy)

      await openPanel('mdi')

      expect(spy).toHaveBeenCalledWith(icons.length)
    })

    it('should not load the icons again when the panel is opened a second time', async () => {
      await activate()

      await openPanel('mdi')
      await openPanel('mdi') // closes
      await openPanel('mdi') // opens again

      expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledTimes(1)
    })

    it('should use an empty list when the response contains no icons', async () => {
      iconsApiSpy.findIconsByCriteria.and.returnValue(of({}) as any)
      await activate()

      await openPanel('mdi')

      expect(component.iconsByPrefix()['mdi']).toEqual([])
    })

    it('should display an error and not cache when loading the icons fails', async () => {
      iconsApiSpy.findIconsByCriteria.and.returnValue(throwError(() => ({ status: 500 })))
      await activate()

      await openPanel('mdi')

      expect(msgServiceSpy.error).toHaveBeenCalledWith({
        summaryKey: 'ICONSET.ICONS.LOAD_ERROR',
        detailKey: 'EXCEPTIONS.HTTP_STATUS_500.ICONSETS'
      })
      expect(component.iconsByPrefix()['mdi']).toBeUndefined()
      expect(component.isLoadingIcons('mdi')).toBeFalse()
    })

    it('should not load icons when no theme name is given', async () => {
      component.onPanelChange('mdi')

      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })

    it('should accept an empty or numeric panel value', async () => {
      await activate()

      component.onPanelChange(null)
      expect(component.openPanels()).toEqual([])

      component.onPanelChange([1, 2])
      expect(component.openPanels()).toEqual(['1', '2'])
    })

    it('should not load the icons twice while they are loading', async () => {
      await activate()
      component.loadingPrefixes.set(['mdi'])

      component.onPanelChange(['mdi'])

      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })
  })

  describe('onFileSelected', () => {
    const file = new File(['{"prefix":"mdi"}'], 'mdi.json', { type: 'application/json' })

    it('should upload the file and reload the iconsets', async () => {
      await activate()
      iconsApiSpy.findIconSetsByRefId.calls.reset()

      await selectFile(file)

      expect(iconsApiSpy.uploadIconSet).toHaveBeenCalledOnceWith({ refId: 'theme', body: file })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.UPLOAD.OK' })
      expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    })

    it('should load the icons of the opened panels again after the upload', async () => {
      await activate()
      await openPanel('mdi')
      iconsApiSpy.findIconsByCriteria.calls.reset()

      await selectFile(file)

      expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledOnceWith({
        refId: 'theme',
        iconCriteria: { prefix: 'mdi' }
      })
    })

    it('should reset the file input to allow selecting the same file again', async () => {
      await activate()

      const input = await selectFile(file)

      expect(input.value).toBe('')
    })

    it('should display an error when the upload fails', async () => {
      await activate()
      iconsApiSpy.uploadIconSet.and.returnValue(throwError(() => new Error('failed')))

      await selectFile(file)

      expect(msgServiceSpy.error).toHaveBeenCalledWith({
        summaryKey: 'ICONSET.UPLOAD.NOK',
        detailKey: 'EXCEPTIONS.HTTP_STATUS_0.ICONSETS' // no status on a generic error
      })
    })

    it('should display a specific error when the iconset already exists', async () => {
      await activate()
      iconsApiSpy.uploadIconSet.and.returnValue(
        throwError(() => ({ status: 400, error: { errorCode: 'ICONSET_ALREADY_EXISTS' } }))
      )

      await selectFile(file)

      expect(msgServiceSpy.error).toHaveBeenCalledWith({
        summaryKey: 'ICONSET.UPLOAD.EXISTS',
        detailKey: 'EXCEPTIONS.HTTP_STATUS_400.ICONSETS'
      })
    })

    it('should not upload when no file was selected', async () => {
      await activate()

      await selectFile()

      expect(iconsApiSpy.uploadIconSet).not.toHaveBeenCalled()
    })

    it('should not upload when no theme name is given', async () => {
      await selectFile(file)

      expect(iconsApiSpy.uploadIconSet).not.toHaveBeenCalled()
    })
  })

  describe('onDelete', () => {
    it('should delete the iconset without confirmation and reload the iconsets', async () => {
      await activate()
      iconsApiSpy.findIconSetsByRefId.calls.reset()

      const button = query('#th_detail_icons_action_delete_mdi button') as HTMLElement
      button.click()

      expect(iconsApiSpy.deleteIconSetByRefIdAndPrefix).toHaveBeenCalledOnceWith({ refId: 'theme', prefix: 'mdi' })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.DELETE.OK' })
      expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    })

    it('should not toggle the panel when the delete button is clicked', async () => {
      await activate()

      const button = query('#th_detail_icons_action_delete_mdi button') as HTMLElement
      button.click()
      fixture.detectChanges()

      expect(component.openPanels()).toEqual([])
      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })

    it('should remove the panel and its icons after the deletion', async () => {
      await activate()
      await openPanel('mdi')

      // the component sorts the iconsets by name, so do not rely on the array order here
      const mdiSet = iconSets.find((is) => is.prefix === 'mdi')!
      component.onDelete(mdiSet)

      expect(component.openPanels()).toEqual([])
      expect(component.iconsByPrefix()['mdi']).toBeUndefined()
    })

    it('should display an error when the deletion fails', async () => {
      iconsApiSpy.deleteIconSetByRefIdAndPrefix.and.returnValue(throwError(() => new Error('failed')))

      component.onDelete(iconSets[0])

      expect(msgServiceSpy.error).toHaveBeenCalledWith({
        summaryKey: 'ICONSET.DELETE.NOK',
        detailKey: 'EXCEPTIONS.HTTP_STATUS_0.ICONSETS' // no status on a generic error
      })
    })
  })

  it('should open the file dialog when the add button is clicked', async () => {
    await activate()
    const input = query('#th_detail_icons_upload_input') as HTMLInputElement
    const clickSpy = spyOn(input, 'click')

    const button = query('#th_detail_icons_action_add button') as HTMLElement
    button.click()

    expect(clickSpy).toHaveBeenCalled()
  })
})
