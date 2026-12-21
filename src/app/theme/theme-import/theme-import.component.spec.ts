import { HttpResponse, provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { FormControl, FormGroup } from '@angular/forms'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateService } from '@ngx-translate/core'
import { of, throwError } from 'rxjs'

import { PortalMessageService } from '@onecx/angular-integration-interface'
import { provideTranslateTestingService } from '@onecx/angular-testing'

import { Theme, ThemesAPIService } from 'src/app/shared/generated'
import { ThemeImportComponent } from './theme-import.component'

describe('ThemeImportComponent', () => {
  let component: ThemeImportComponent
  let fixture: ComponentFixture<ThemeImportComponent>
  const themes: Theme[] = [
    { name: 'theme1', displayName: 'Theme-1' },
    { name: 'theme2', displayName: 'Theme-2' }
  ]
  const formGroup = new FormGroup({
    themeName: new FormControl<string | null>(null),
    displayName: new FormControl<string | null>(null)
  })

  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])
  const themesApiSpy = jasmine.createSpyObj<ThemesAPIService>('ThemesAPIService', ['importThemes'])

  // onImportSelectFile reads the file fire-and-forget (it no longer returns a promise),
  // so flush the microtask queue to let the async processing settle before asserting.
  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ThemeImportComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        })
      ]
    })
      .overrideComponent(ThemeImportComponent, {
        add: {
          providers: [
            { provide: ThemesAPIService, useValue: themesApiSpy },
            { provide: PortalMessageService, useValue: msgServiceSpy }
          ]
        }
      })
      .compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
    msgServiceSpy.success.calls.reset()
    msgServiceSpy.error.calls.reset()
    themesApiSpy.importThemes.calls.reset()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(ThemeImportComponent)
    component = fixture.componentInstance
    component.visible.set(true)
    fixture.componentRef.setInput('themes', themes)
    component.formGroup = formGroup
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should clear form on hide', () => {
    component.importError.set('GENERAL')
    component.themeSnapshot.set({ themes: { theme: {} } })
    component.themeNameExists.set(true)
    component.displayNameExists.set(true)

    component.visible.set(false)
    fixture.detectChanges()

    expect(component.themeSnapshot()).toBeNull()
    expect(component.importError()).toBe('NONE')
    expect(component.themeNameExists()).toBeFalse()
    expect(component.displayNameExists()).toBeFalse()
  })

  describe('upload', () => {
    it('should return early when event has no files', () => {
      const event = jasmine.createSpyObj('event', [], { files: undefined })

      component.onImportSelectFile(event)

      expect(component.themeSnapshot()).toBeNull()
    })

    it('should return early when event files is empty', () => {
      const event = jasmine.createSpyObj('event', [], { files: [] })

      component.onImportSelectFile(event)

      expect(component.themeSnapshot()).toBeNull()
    })

    it('should read file on theme import select - with displayName', async () => {
      const themeSnapshot = JSON.stringify({
        themes: {
          themeName: {
            displayName: 'themeDisplayName',
            logoUrl: 'logo_url',
            properties: {
              general: { 'primary-color': '#000000' }
            }
          }
        }
      })
      const file = new File([themeSnapshot], 'file_name')
      spyOn(file, 'text').and.resolveTo(themeSnapshot)
      const event = jasmine.createSpyObj('event', [], { files: [file] })

      component.onImportSelectFile(event)
      await settle()

      expect(component.importError()).toBe('NONE')
      expect(component.themeSnapshot()).toBeDefined()
      expect(component.properties()).toEqual({ general: { 'primary-color': '#000000' } })
      expect(component.formGroup.controls['themeName'].value).toEqual('themeName')
      expect(component.formGroup.controls['displayName'].value).toEqual('themeDisplayName')
      expect(component.themeNameExists()).toBe(false)
    })

    it('should read file on theme import select - without displayName', async () => {
      const themeSnapshot = JSON.stringify({
        themes: {
          themeName: {
            logoUrl: 'logo_url'
          }
        }
      })
      const file = new File([themeSnapshot], 'file_name')
      spyOn(file, 'text').and.resolveTo(themeSnapshot)
      const event = jasmine.createSpyObj('event', [], { files: [file] })

      component.onImportSelectFile(event)
      await settle()

      expect(component.importError()).toBe('NONE')
      expect(component.themeSnapshot()).toBeDefined()
      expect(component.formGroup.controls['themeName'].value).toEqual('themeName')
      expect(component.formGroup.controls['displayName'].value).toBeNull()
      expect(component.formGroup.valid).toBeFalse()
    })

    it('should indicate and log error on invalid data', async () => {
      spyOn(console, 'error')
      const invalidContent = '{"invalid": "invalidProperty"}'
      const file = new File([invalidContent], 'file_name')
      spyOn(file, 'text').and.resolveTo(invalidContent)
      const event = jasmine.createSpyObj('event', [], { files: [file] })

      component.onImportSelectFile(event)
      await settle()

      expect(component.importError()).toBe('CONTENT')
      expect(component.themeSnapshot()).toBeDefined()
      expect(console.error).toHaveBeenCalledOnceWith('Theme Import Error: not valid data ')
    })

    it('should log error on data parsing error', async () => {
      spyOn(console, 'error')

      const file = new File(['notJsonFile'], 'file_name')
      spyOn(file, 'text').and.resolveTo('notJsonFile')
      const event = jasmine.createSpyObj('event', [], { files: [file] })

      component.onImportSelectFile(event)
      await settle()

      expect(component.importError()).toBe('GENERAL')
      expect(component.themeSnapshot()).toBeNull()
      expect(console.error).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ message: jasmine.stringMatching('Theme Import Error: parse error') })
      )
    })

    it('should indicate theme name existance if already present', async () => {
      const themeSnapshot = JSON.stringify({
        themes: {
          theme1: {
            displayName: 'Theme-1',
            logoUrl: 'logo_url',
            properties: {}
          }
        }
      })
      const file = new File([themeSnapshot], 'file_name')
      spyOn(file, 'text').and.resolveTo(themeSnapshot)
      const event = jasmine.createSpyObj('event', [], { files: [file] })

      component.onImportSelectFile(event)
      await settle()

      expect(component.importError()).toBe('NONE')
      expect(component.themeSnapshot()).toBeDefined()
      expect(component.themeNameExists()).toBe(true)
      expect(component.displayNameExists()).toBe(true)
    })

    it('should clear error and import data on import clear', () => {
      component.themeSnapshot.set({
        themes: {
          themeName: {
            logoUrl: 'logo_url'
          }
        }
      })
      component.importError.set('GENERAL')

      component.onImportClear()

      expect(component.themeSnapshot()).toBeNull()
      expect(component.importError()).toBe('NONE')
    })
  })

  describe('import', () => {
    it('should send new theme on import success', async () => {
      spyOn(component.uploaded, 'emit')
      themesApiSpy.importThemes.and.returnValue(
        of(
          new HttpResponse({
            body: { id: 'id', name: 'themeName', displayName: 'themeDisplayName' }
          })
        )
      )
      component.themeSnapshot.set({
        id: 'id',
        created: 'created',
        themes: { ['theme']: { description: 'themeDescription' } }
      })
      component.formGroup.controls['themeName'].setValue('themeName')
      component.formGroup.controls['displayName'].setValue('themeDisplayName')
      component.properties.set({})

      component.onImportUpload()

      expect(msgServiceSpy.success).toHaveBeenCalledOnceWith({ summaryKey: 'THEME.IMPORT.THEME_SUCCESS' })
      expect(component.uploaded.emit).toHaveBeenCalledWith({
        name: 'themeName',
        displayName: 'themeDisplayName'
      })
    })

    it('should prevent import if no themes available', () => {
      themesApiSpy.importThemes.and.returnValue(of(new HttpResponse({ body: { id: 'id' } })))
      component.formGroup.controls['themeName'].setValue('themeName')
      component.formGroup.controls['displayName'].setValue('themeDisplayName')
      component.properties.set({})

      component.onImportUpload()

      expect(component.themeNameExists()).toBe(false)
      expect(component.displayNameExists()).toBe(false)
    })

    it('should prevent import if form is not ready', () => {
      themesApiSpy.importThemes.and.returnValue(of(new HttpResponse({ body: { id: 'id' } })))

      component.formGroup.controls['themeName'].setValue('themeName')
      component.formGroup.controls['displayName'].setValue(null)
      component.formGroup.controls['displayName'].setErrors({ required: true })
      component.formGroup.controls['displayName'].markAsDirty()
      component.onImportUpload()

      expect(themesApiSpy.importThemes).not.toHaveBeenCalled()
    })

    it('should display error on api call fail during upload', () => {
      themesApiSpy.importThemes.and.returnValue(throwError(() => new Error()))
      component.themeSnapshot.set({
        id: 'id',
        created: 'created',
        themes: { ['theme']: { description: 'themeDescription' } }
      })

      component.formGroup.controls['themeName'].setValue('themeName')
      component.formGroup.controls['displayName'].setValue('themeDisplayName')
      component.properties.set({})
      component.onImportUpload()

      expect(msgServiceSpy.error).toHaveBeenCalledOnceWith({ summaryKey: 'THEME.IMPORT.THEME_FAIL' })
    })
  })

  it('should not check existence if form is not ready', () => {
    component.themeNameExists.set(true)
    spyOnProperty(component.formGroup, 'valid').and.returnValue(false)
    component.onThemeNameChange()

    expect(component.themeNameExists()).toBeTrue()
  })

  describe('isFormValid', () => {
    beforeEach(() => {
      fixture = TestBed.createComponent(ThemeImportComponent)
      component = fixture.componentInstance
      component.visible.set(true)
      fixture.componentRef.setInput('themes', [])
      fixture.detectChanges()
    })

    it('should reflect form validity on status change', () => {
      expect(component.isFormValid()).toBeFalse()
      component.formGroup.controls['themeName'].setValue('theme1')
      component.formGroup.controls['displayName'].setValue('Theme Display')
      expect(component.isFormValid()).toBeTrue()
    })
  })

  describe('httpHeaders', () => {
    it('should include Content-Type header when dialog is visible', () => {
      component.visible.set(true)
      expect(component.httpHeaders().get('Content-Type')).toBe('application/json')
    })

    it('should return empty headers when dialog is not visible', () => {
      component.visible.set(false)
      expect(component.httpHeaders().get('Content-Type')).toBeNull()
    })
  })
})
